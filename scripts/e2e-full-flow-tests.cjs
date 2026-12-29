/**
 * Full-flow E2E test covering the end-to-end user lifecycle + Sprint 0/1 hardening:
 *   Register (httpOnly cookies) -> Workspace -> Project -> Overdue Task ->
 *   Risk Detection -> Comment -> Note -> Doc -> Invite/Accept ->
 *   Refresh Rotation & Replay Rejection -> Logout Revocation ->
 *   Forgot Password (no token leak) -> ThrottlerGuard + trust proxy (429) ->
 *   Web Middleware Public/Auth/Invite Route Checks.
 *
 * Requires running API (and optionally Web) + .env.test (for base URLs).
 * Run: node scripts/e2e-full-flow-tests.cjs
 */
const cfg = require('./test-env.cjs')

const API = cfg.base
const WEB = cfg.web
const SUFFIX = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
const PASSWORD = 'FullFlow#2027!'

let passed = 0
let failed = 0
const failures = []

function ok(name, cond, detail = '') {
  if (cond) {
    passed++
    console.log(`  PASS ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` :: ${detail}` : ''}`)
    console.log(`  FAIL ${name} ${detail}`)
  }
}

function parseSetCookies(res) {
  const rawList =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [res.headers.get('set-cookie')].filter(Boolean)
  const cookies = {}
  for (const raw of rawList) {
    const parts = raw.split(';').map((s) => s.trim())
    const [nv, ...attrs] = parts
    const eq = nv.indexOf('=')
    if (eq === -1) continue
    const name = nv.slice(0, eq)
    const value = decodeURIComponent(nv.slice(eq + 1))
    const lowerAttrs = attrs.map((a) => a.toLowerCase())
    cookies[name] = {
      value,
      httpOnly: lowerAttrs.includes('httponly'),
      sameSiteLax: lowerAttrs.includes('samesite=lax'),
      raw,
    }
  }
  return cookies
}

async function api(method, path, { cookieHeader, token, workspaceId, body, extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) }
  if (cookieHeader) headers.Cookie = cookieHeader
  if (token) headers.Authorization = `Bearer ${token}`
  if (workspaceId) headers['X-Workspace-ID'] = workspaceId
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try {
    json = await res.json()
  } catch {
    /* non-JSON */
  }
  return { res, json, cookies: parseSetCookies(res) }
}

async function main() {
  console.log('== 1. REGISTER & HTTPONLY COOKIE FLOW ==')
  const ownerEmail = `fullflow.owner.${SUFFIX}@example.test`
  const regOwner = await api('POST', '/auth/register', {
    body: { email: ownerEmail, name: 'FullFlow Owner', password: PASSWORD },
  })
  ok('register owner returns 201', regOwner.res.status === 201, `got ${regOwner.res.status}`)
  const accessC = regOwner.cookies.mos_access_token
  const refreshC = regOwner.cookies.mos_refresh_token
  ok('sets httpOnly SameSite=Lax access cookie', Boolean(accessC?.httpOnly && accessC?.sameSiteLax))
  ok('sets httpOnly SameSite=Lax refresh cookie', Boolean(refreshC?.httpOnly && refreshC?.sameSiteLax))

  const ownerAccess1 = accessC?.value
  const ownerRefresh1 = refreshC?.value
  const cookieHeader1 = `mos_access_token=${encodeURIComponent(ownerAccess1)}; mos_refresh_token=${encodeURIComponent(ownerRefresh1)}`

  const meRes = await api('GET', '/auth/me', { cookieHeader: `mos_access_token=${encodeURIComponent(ownerAccess1)}` })
  ok('GET /auth/me authenticates via httpOnly cookie alone', meRes.res.status === 200 && meRes.json?.data?.email === ownerEmail)

  console.log('\n== 2. WORKSPACE, SETTINGS & INVITE FLOW ==')
  const wsRes = await api('POST', '/workspaces', {
    cookieHeader: cookieHeader1,
    body: { name: `FullFlow WS ${SUFFIX}`, slug: `fullflow-${SUFFIX}` },
  })
  ok('create workspace returns 201', wsRes.res.status === 201, `got ${wsRes.res.status}`)
  const wsId = wsRes.json?.data?.id

  const settingsPatch = await api('PATCH', `/workspaces/${wsId}/settings`, {
    cookieHeader: cookieHeader1,
    workspaceId: '00000000-0000-4000-8000-000000000001',
    body: { enabledModules: ['goals', 'organization'], locale: 'id', currency: 'IDR' },
  })
  ok('update workspace settings ignores stale ambient X-Workspace-ID header (200)', settingsPatch.res.status === 200)

  const memberEmail = `fullflow.member.${SUFFIX}@example.test`
  const inviteRes = await api('POST', '/members/invite', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { email: memberEmail },
  })
  ok('invite member returns 201', inviteRes.res.status === 201, `got ${inviteRes.res.status}`)
  const inviteToken =
    inviteRes.json?.data?.invitation?.token ?? inviteRes.json?.data?.inviteLink?.split('/').pop()
  ok('invite token present', Boolean(inviteToken))

  const wsInvitesRes = await api('GET', '/members/invitations', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  ok(
    'GET /members/invitations lists pending workspace invitation',
    wsInvitesRes.res.status === 200 &&
      (wsInvitesRes.json?.data ?? []).some((inv) => inv.email === memberEmail),
  )

  const regMember = await api('POST', '/auth/register', {
    body: { email: memberEmail, name: 'FullFlow Member', password: PASSWORD },
  })
  ok('register invited member returns 201', regMember.res.status === 201)
  const memberCookie = `mos_access_token=${encodeURIComponent(regMember.cookies.mos_access_token?.value)}`

  const myInvitesRes = await api('GET', '/members/my-invitations', {
    cookieHeader: memberCookie,
  })
  ok(
    'GET /members/my-invitations surfaces pending invitation without workspace header',
    myInvitesRes.res.status === 200 &&
      (myInvitesRes.json?.data ?? []).some((inv) => inv.workspaceId === wsId),
  )

  const acceptRes = await api('POST', '/members/accept-invitation', {
    cookieHeader: memberCookie,
    body: { token: inviteToken },
  })
  ok('accept invitation returns 200/201', acceptRes.res.status === 200 || acceptRes.res.status === 201, `got ${acceptRes.res.status}`)

  const memberProjects = await api('GET', '/projects', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
  })
  ok('invited member can access workspace projects', memberProjects.res.status === 200)

  console.log('\n== 3. PROJECT -> OVERDUE TASK -> RISK -> COMMENT -> NOTE -> DOC ==')
  const projRes = await api('POST', '/projects', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      name: 'Client Website Redesign',
      description: 'Full-flow E2E project',
      clientName: 'PT Kreatif Nusantara',
      clientContact: '6281234567890',
    },
  })
  ok('create project with clientName returns 201', projRes.res.status === 201 && projRes.json?.data?.clientName === 'PT Kreatif Nusantara')
  const projectId = projRes.json?.data?.id

  const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const taskRes = await api('POST', '/tasks', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      title: 'Overdue wireframe delivery',
      projectId,
      dueDate: yesterday,
      priority: 'high',
    },
  })
  ok('create overdue task returns 201', taskRes.res.status === 201, `got ${taskRes.res.status}`)
  const taskId = taskRes.json?.data?.id

  const riskRes = await api('GET', '/analytics/risks', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const signals = riskRes.json?.data?.signals ?? riskRes.json?.data ?? []
  ok(
    'RiskService detects overdue signal for project/task',
    riskRes.res.status === 200 && Array.isArray(signals) && signals.some((s) => s.type === 'overdue'),
    `signals=${JSON.stringify(signals).slice(0, 200)}`,
  )

  const commentRes = await api('POST', '/comments', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
    body: { taskId, content: 'Checking overdue blocker from member' },
  })
  ok('member can comment on task', commentRes.res.status === 201, `got ${commentRes.res.status}`)

  const noteRes = await api('POST', '/notes', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'Kickoff Notes', projectId, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Scope locked' }] }] },
  })
  ok('create project note returns 201', noteRes.res.status === 201)

  const docRes = await api('POST', '/docs', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'Budget Sheet', type: 'xlsx', projectId },
  })
  ok('create blank xlsx doc returns 201', docRes.res.status === 201, `got ${docRes.res.status}`)
  const docId = docRes.json?.data?.id

  const dlRes = await fetch(`${API}/docs/${docId}/download`, {
    headers: { Cookie: cookieHeader1, 'X-Workspace-ID': wsId },
  })
  const dlBuf = Buffer.from(await dlRes.arrayBuffer())
  ok(
    'download streams valid xlsx zip via storage module',
    dlRes.status === 200 && dlBuf.slice(0, 2).toString('utf8') === 'PK',
    `status=${dlRes.status} bytes=${dlBuf.length}`,
  )

  const delDocRes = await api('DELETE', `/docs/${docId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  ok('soft-delete doc returns 200', delDocRes.res.status === 200)

  const linkedDocRes = await api('POST', '/docs', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'SOP Kickoff E2E', type: 'docx', projectId },
  })
  ok('create shared project doc for linking returns 201', linkedDocRes.res.status === 201)
  const linkedDocId = linkedDocRes.json?.data?.id

  const personalDocRes = await api('POST', '/docs/personal', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'Personal Secret Doc', type: 'docx' },
  })
  ok('create personal doc for isolation check returns 201', personalDocRes.res.status === 201)
  const personalDocId = personalDocRes.json?.data?.id

  const badTaskLinkRes = await api('PATCH', `/tasks/${taskId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { relatedDocIds: [personalDocId] },
  })
  ok('linking personal doc to task is rejected with 400', badTaskLinkRes.res.status === 400, `got ${badTaskLinkRes.res.status}`)

  const goodTaskLinkRes = await api('PATCH', `/tasks/${taskId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      description: `Cek dokumen [[doc:${linkedDocId}|SOP Kickoff E2E]] sebelum mulai`,
      relatedDocIds: [linkedDocId],
    },
  })
  ok(
    'linking shared doc to task returns enriched relatedDocs',
    goodTaskLinkRes.res.status === 200 &&
      goodTaskLinkRes.json?.data?.relatedDocs?.[0]?.id === linkedDocId,
    JSON.stringify(goodTaskLinkRes.json?.data?.relatedDocs),
  )

  const projectLinkRes = await api('PATCH', `/projects/${projectId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      description: `Referensi utama: [[doc:${linkedDocId}|SOP Kickoff E2E]]`,
      relatedDocIds: [linkedDocId],
    },
  })
  ok(
    'linking shared doc to project brief returns enriched relatedDocs',
    projectLinkRes.res.status === 200 &&
      projectLinkRes.json?.data?.relatedDocs?.[0]?.id === linkedDocId,
  )

  const pinNoteRes = await api('PATCH', `/notes/${noteRes.json?.data?.id}/pin`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { pinned: true },
  })
  ok('pin project note returns 200', pinNoteRes.res.status === 200)

  const customWfRes = await api('POST', '/workflows', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      name: 'Board Kustom Proyek E2E',
      entityType: 'task',
      states: [
        { name: 'Survei Site', statusCategory: 'todo', position: 0, isInitial: true },
        { name: 'BAST / Selesai', statusCategory: 'done', position: 1, isFinal: true },
      ],
    },
  })
  ok('create custom free-flow task workflow returns 201', customWfRes.res.status === 201)
  const customWfId = customWfRes.json?.data?.id
  const customWfDetail = await api('GET', `/workflows/${customWfId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const finalState = customWfDetail.json?.data?.states?.find((s) => s.isFinal)
  const initState = customWfDetail.json?.data?.states?.find((s) => s.isInitial)
  if (initState) {
    const renameStateRes = await api('PATCH', `/workflows/${customWfId}/states/${initState.id}`, {
      cookieHeader: cookieHeader1,
      workspaceId: wsId,
      body: { name: 'Survei Awal' },
    })
    ok('PATCH workflow state rename returns 200', renameStateRes.res.status === 200)
  }
  const customProjRes = await api('POST', '/projects', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { name: 'Custom Board Project', workflowId: customWfId, status: 'active' },
  })
  const customProjId = customProjRes.json?.data?.id
  const customTaskRes = await api('POST', '/tasks', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'Task di custom board', projectId: customProjId },
  })
  const customTaskId = customTaskRes.json?.data?.id
  ok(
    'task created in workflow project inherits workflowId and initial workflowStateId',
    customTaskRes.res.status === 201 &&
      customTaskRes.json?.data?.workflowId === customWfId &&
      customTaskRes.json?.data?.workflowStateId === initState?.id,
  )
  const moveCustomRes = await api('PATCH', `/tasks/${customTaskId}/move`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { status: 'done', workflowStateId: finalState?.id, position: 0 },
  })
  const afterProjRes = await api('GET', `/projects/${customProjId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  ok(
    'moving task across custom workflow states succeeds and updates project progress to 100',
    moveCustomRes.res.status === 200 && Number(afterProjRes.json?.data?.progress) === 100,
    `status=${moveCustomRes.res.status} prog=${afterProjRes.json?.data?.progress}`,
  )

  console.log('\n== 3B. CLIENT PORTAL, APPROVAL TRACKER & WEEKLY DIGEST ==')
  const portalLinkRes = await api('POST', `/projects/${projectId}/portal/link`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { pin: '4829', revisionLimit: 1 },
  })
  ok('create PIN-protected portal link returns 201', portalLinkRes.res.status === 201 && portalLinkRes.json?.data?.hasPin === true)
  const portalToken = portalLinkRes.json?.data?.token

  const delivRes = await api('POST', `/projects/${projectId}/portal/deliverables`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { title: 'Homepage UI Mockup', description: 'Draft awal halaman utama' },
  })
  ok('add deliverable to portal returns 201', delivRes.res.status === 201)
  const delivId = delivRes.json?.data?.id

  const lockedPortal = await api('GET', `/portal/${portalToken}`)
  ok('public portal hides deliverables before PIN verification', lockedPortal.res.status === 200 && lockedPortal.json?.data?.unlocked === false && lockedPortal.json?.data?.deliverables?.length === 0)

  const wrongPin = await api('POST', `/portal/${portalToken}/verify-pin`, {
    body: { pin: '0000' },
  })
  ok('wrong portal PIN returns 401', wrongPin.res.status === 401)

  const goodPin = await api('POST', `/portal/${portalToken}/verify-pin`, {
    body: { pin: '4829' },
  })
  ok('correct portal PIN unlocks deliverables', goodPin.res.status === 200 && goodPin.json?.data?.portal?.unlocked === true)
  const portalSession = goodPin.json?.data?.portalSession

  const revReq1 = await api('POST', `/portal/${portalToken}/deliverables/${delivId}/respond`, {
    body: { action: 'request_revision', note: 'Ganti warna hero', clientName: 'Andi Klien' },
    extraHeaders: { 'X-Portal-Session': portalSession },
  })
  ok('client revision request recorded (1/1)', revReq1.res.status === 200 && revReq1.json?.data?.revisionCount === 1)

  const revReq2 = await api('POST', `/portal/${portalToken}/deliverables/${delivId}/respond`, {
    body: { action: 'request_revision', note: 'Revisi ke-2' },
    extraHeaders: { 'X-Portal-Session': portalSession },
  })
  ok('exceeding revision quota rejected with 400', revReq2.res.status === 400)

  const digestRes = await api('POST', '/dashboards/digest/send', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  ok('weekly digest endpoint dispatches summary', digestRes.res.status === 201 && digestRes.json?.data?.overdueTasks >= 1)

  console.log('\n== 3C. RECURRING TAX TASK & CHECKLIST (MODE 2 DELTA) ==')
  const recTaskRes = await api('POST', '/tasks', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      title: `Lapor PPh Masa ${SUFFIX}`,
      projectId,
      dueDate: '2027-01-20',
      recurrenceRule: 'monthly',
      checklist: [{ id: 'doc-1', label: 'Bukti Potong', done: true }],
    },
  })
  ok('create recurring task with checklist returns 201', recTaskRes.res.status === 201)
  const recTaskId = recTaskRes.json?.data?.id

  const completeRec = await api('PATCH', `/tasks/${recTaskId}/status`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { status: 'done' },
  })
  ok('complete recurring task returns 200', completeRec.res.status === 200)

  const tasksListAfter = await api('GET', `/tasks?projectId=${projectId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const spawned = (tasksListAfter.json?.data ?? []).find(
    (t) =>
      t.title === `Lapor PPh Masa ${SUFFIX}` &&
      t.id !== recTaskId &&
      t.status === 'todo' &&
      String(t.dueDate || '').startsWith('2027-02-20'),
  )
  ok(
    'completing monthly recurring task auto-spawns next month cycle with reset checklist',
    Boolean(spawned && spawned.checklist?.[0]?.done === false),
    JSON.stringify(spawned),
  )

  console.log('\n== 3D. MODE 3 RAB / TERMIN & WORKSPACE USAGE QUOTA ==')
  const rabPatch = await api('PATCH', `/projects/${projectId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      budgetAmount: 250000000,
      billedAmount: 75000000,
    },
  })
  ok(
    'update project RAB & termin billed amounts persists bigint strings',
    rabPatch.res.status === 200 &&
      String(rabPatch.json?.data?.budgetAmount) === '250000000' &&
      String(rabPatch.json?.data?.billedAmount) === '75000000',
    JSON.stringify(rabPatch.json),
  )

  const usageRes = await api('GET', `/workspaces/${wsId}/usage`, {
    cookieHeader: cookieHeader1,
  })
  ok(
    'workspace usage returns plan limits and active counts',
    usageRes.res.status === 200 &&
      usageRes.json?.data?.plan === 'free' &&
      usageRes.json?.data?.limits?.maxMembers === 8 &&
      usageRes.json?.data?.usage?.activeMembers >= 2 &&
      usageRes.json?.data?.usage?.activeProjects >= 1,
    JSON.stringify(usageRes.json),
  )

  const unauthUsage = await api('GET', `/workspaces/${wsId}/usage`)
  ok('unauthenticated workspace usage returns 401', unauthUsage.res.status === 401)

  console.log('\n== 3E. TEAM LEAD AUTO-REVIEW, WORKFLOW NOTIFICATIONS & GOALS ALIGNMENT ==')
  const membersRes = await api('GET', '/members', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const allMembers = membersRes.json?.data ?? []
  const ownerMember = allMembers.find((m) => m.profile?.email === ownerEmail || m.user?.email === ownerEmail) ?? allMembers[0]
  const invitedMember = allMembers.find((m) => m.id !== ownerMember?.id) ?? ownerMember
  ok(
    'members list resolved with real profile name, email, and roles (no Unknown)',
    Boolean(
      ownerMember?.id &&
        invitedMember?.id &&
        ownerMember?.profile?.email === ownerEmail &&
        Array.isArray(ownerMember?.roles) &&
        ownerMember.roles.length > 0,
    ),
    JSON.stringify(ownerMember),
  )

  const memberMeRes = await api('GET', '/members/me', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
  })
  ok(
    'GET /members/me returns caller memberId, permissions, and tightened Member role',
    memberMeRes.res.status === 200 &&
      memberMeRes.json?.data?.memberId === invitedMember.id &&
      !memberMeRes.json?.data?.permissions?.includes('dashboard.read') &&
      memberMeRes.json?.data?.permissions?.includes('task.create'),
    JSON.stringify(memberMeRes.json?.data),
  )

  const teamRes = await api('POST', '/teams', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { name: 'Engineering Lead Squad', leadMemberId: ownerMember.id },
  })
  ok('create team with leadMemberId returns 201', teamRes.res.status === 201, JSON.stringify(teamRes.json))
  const leadTeamId = teamRes.json?.data?.id

  const subTeamRes = await api('POST', '/teams', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { name: 'Backend Sub-Unit', parentId: leadTeamId, leadMemberId: ownerMember.id },
  })
  ok('create child division with parentId returns 201', subTeamRes.res.status === 201 && subTeamRes.json?.data?.parentId === leadTeamId)

  await api('PATCH', `/projects/${projectId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { teamId: leadTeamId, ownerMemberId: ownerMember.id },
  })

  const wfRes = await api('POST', '/workflows', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      name: 'Lead Approval Board',
      entityType: 'task',
      states: [
        { name: 'Working', statusCategory: 'in_progress', position: 0, isInitial: true },
        {
          name: 'Lead Review',
          statusCategory: 'review',
          position: 1,
          autoAssignReviewer: 'team_lead',
          notifyTargetType: 'team_lead',
        },
        {
          name: 'Approved Done',
          statusCategory: 'done',
          position: 2,
          isFinal: true,
          notifyTargetType: 'assignee',
        },
      ],
    },
  })
  ok('create workflow with notifyTargetType + autoAssignReviewer rules returns 201', wfRes.res.status === 201, JSON.stringify(wfRes.json))
  const wfDataId = wfRes.json?.data?.id
  const wfDetail = await api('GET', `/workflows/${wfDataId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const wfData = wfDetail.json?.data
  const workingState = wfData?.states?.find((s) => s.name === 'Working')
  const leadReviewState = wfData?.states?.find((s) => s.name === 'Lead Review')
  const approvedDoneState = wfData?.states?.find((s) => s.name === 'Approved Done')

  await api('PATCH', `/projects/${projectId}`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { workflowId: wfData.id },
  })

  const submitTaskRes = await api('POST', '/tasks', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
    body: {
      title: 'Deliverable Ready For Lead Review',
      projectId,
      assigneeId: invitedMember.id,
      workflowId: wfData.id,
      workflowStateId: workingState.id,
      status: 'in_progress',
    },
  })
  ok('member creates task in custom workflow returns 201', submitTaskRes.res.status === 201)
  const submitTaskId = submitTaskRes.json?.data?.id

  const submitToReview = await api('PATCH', `/tasks/${submitTaskId}/move`, {
    cookieHeader: memberCookie,
    workspaceId: wsId,
    body: { status: 'review', workflowStateId: leadReviewState.id },
  })
  ok(
    'moving task to Lead Review auto-assigns team lead as reviewerId',
    submitToReview.res.status === 200 && submitToReview.json?.data?.reviewerId === ownerMember.id,
    JSON.stringify(submitToReview.json?.data),
  )

  const ownerNotifs = await api('GET', '/notifications?unreadOnly=true', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  const reviewNotif = (ownerNotifs.json?.data?.items ?? []).find((n) => n.entityId === submitTaskId)
  ok(
    'team lead receives in-app notification for task entering Lead Review',
    ownerNotifs.res.status === 200 && Boolean(reviewNotif) && ownerNotifs.json?.data?.unreadCount >= 1,
    JSON.stringify(ownerNotifs.json?.data),
  )

  // Keep reviewTask open for Dashboard UI Approval check, and test assignee notify on a 2nd task
  const secondTaskRes = await api('POST', '/tasks', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
    body: {
      title: 'Approve Notify Assignee Check',
      projectId,
      assigneeId: invitedMember.id,
      workflowId: wfData.id,
      workflowStateId: workingState.id,
      status: 'in_progress',
    },
  })
  const secondTaskId = secondTaskRes.json?.data?.id
  await api('PATCH', `/tasks/${secondTaskId}/move`, {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: { status: 'done', workflowStateId: approvedDoneState.id },
  })

  const memberNotifs = await api('GET', '/notifications?unreadOnly=true', {
    cookieHeader: memberCookie,
    workspaceId: wsId,
  })
  const doneNotif = (memberNotifs.json?.data?.items ?? []).find((n) => n.entityId === secondTaskId)
  ok(
    'assignee receives notification when task enters Approved Done state',
    memberNotifs.res.status === 200 && Boolean(doneNotif),
    JSON.stringify(memberNotifs.json?.data),
  )

  const readSingleRes = await api('PATCH', `/notifications/${doneNotif.id}/read`, {
    cookieHeader: memberCookie,
    workspaceId: wsId,
  })
  ok('PATCH /notifications/:id/read marks single notification read', readSingleRes.res.status === 200 && readSingleRes.json?.data?.isRead === true)

  const orgTreeRes = await api('GET', '/organizations', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  let rootOrgId = orgTreeRes.json?.data?.[0]?.id
  if (!rootOrgId) {
    const createOrgRes = await api('POST', '/organizations', {
      cookieHeader: cookieHeader1,
      workspaceId: wsId,
      body: { name: 'PT FullFlow HQ', type: 'company' },
    })
    rootOrgId = createOrgRes.json?.data?.id
  }
  ok('root organization node available for goal hierarchy', Boolean(rootOrgId))
  const topGoalRes = await api('POST', '/goals', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      title: 'Q1 Revenue Growth',
      ownerType: 'organization',
      ownerId: rootOrgId,
      metricSource: 'child_goals',
    },
  })
  ok('create top-level organization goal returns 201', topGoalRes.res.status === 201, JSON.stringify(topGoalRes.json))
  const topGoalId = topGoalRes.json?.data?.id

  const projGoalRes = await api('POST', '/goals', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
    body: {
      title: 'Deliver Website Redesign On Time',
      ownerType: 'project',
      ownerId: projectId,
      parentGoalId: topGoalId,
      metricSource: 'project_progress',
    },
  })
  ok(
    'create auto-calculated project goal aligned with parentGoalId returns 201',
    projGoalRes.res.status === 201 &&
      projGoalRes.json?.data?.parentGoalId === topGoalId &&
      projGoalRes.json?.data?.metricSource === 'project_progress' &&
      typeof projGoalRes.json?.data?.actualPercent === 'number',
    JSON.stringify(projGoalRes.json),
  )

  const wsMetricsRes = await api('GET', '/dashboards/workspace/metrics', {
    cookieHeader: cookieHeader1,
    workspaceId: wsId,
  })
  ok(
    'workspace metrics includes live goalsSummary rollup',
    wsMetricsRes.res.status === 200 &&
      (wsMetricsRes.json?.data?.goalsSummary?.total ?? 0) >= 2 &&
      typeof wsMetricsRes.json?.data?.goalsSummary?.averageProgress === 'number',
    JSON.stringify(wsMetricsRes.json?.data),
  )

  console.log('\n== 4. REFRESH TOKEN ROTATION, REPLAY REJECTION & LOGOUT REVOCATION ==')
  const refreshRes = await api('POST', '/auth/refresh', {
    cookieHeader: `mos_refresh_token=${encodeURIComponent(ownerRefresh1)}`,
  })
  ok('refresh via httpOnly cookie returns 200', refreshRes.res.status === 200, `got ${refreshRes.res.status}`)
  const ownerAccess2 = refreshRes.cookies.mos_access_token?.value
  const ownerRefresh2 = refreshRes.cookies.mos_refresh_token?.value
  ok('rotated refresh token differs from previous token', Boolean(ownerRefresh2 && ownerRefresh2 !== ownerRefresh1))

  const replayOld = await api('POST', '/auth/refresh', {
    cookieHeader: `mos_refresh_token=${encodeURIComponent(ownerRefresh1)}`,
  })
  ok('replaying old refresh token fails with 401', replayOld.res.status === 401, `got ${replayOld.res.status}`)

  const logoutRes = await api('POST', '/auth/logout', {
    cookieHeader: `mos_access_token=${encodeURIComponent(ownerAccess2)}; mos_refresh_token=${encodeURIComponent(ownerRefresh2)}`,
  })
  ok('logout returns 200', logoutRes.res.status === 200)

  const afterLogoutRefresh = await api('POST', '/auth/refresh', {
    cookieHeader: `mos_refresh_token=${encodeURIComponent(ownerRefresh2)}`,
  })
  ok('refresh after logout fails with 401', afterLogoutRefresh.res.status === 401, `got ${afterLogoutRefresh.res.status}`)

  console.log('\n== 5. FORGOT PASSWORD NO-LEAK & THROTTLER + TRUST PROXY ==')
  const throttleIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`
  const fp1 = await api('POST', '/auth/forgot-password', {
    body: { email: ownerEmail },
    extraHeaders: { 'X-Forwarded-For': throttleIp },
  })
  ok('forgot-password returns 200', fp1.res.status === 200)
  ok('forgot-password does NOT leak resetToken', fp1.json?.data?.resetToken === undefined)

  let got429 = false
  for (let i = 0; i < 6; i++) {
    const r = await api('POST', '/auth/forgot-password', {
      body: { email: ownerEmail },
      extraHeaders: { 'X-Forwarded-For': throttleIp },
    })
    if (r.res.status === 429) {
      got429 = true
      break
    }
  }
  ok('ThrottlerGuard + trust proxy enforces 429 on >5 forgot-password requests', got429)

  console.log('\n== 6. WEB MIDDLEWARE PUBLIC / AUTH / INVITE ROUTES ==')
  let webReachable = true
  try {
    const rLogin = await fetch(`${WEB}/login`, { redirect: 'manual' })
    ok('GET /login unauthenticated -> 200', rLogin.status === 200, `got ${rLogin.status}`)
  } catch {
    webReachable = false
    console.log('  SKIP web middleware checks (web server not running at ' + WEB + ')')
  }

  if (webReachable) {
    for (const p of ['/forgot-password', '/reset-password', '/invite/sample-token', '/privacy', `/portal/${portalToken}`]) {
      const r = await fetch(`${WEB}${p}`, { redirect: 'manual' })
      ok(`GET ${p} unauthenticated -> 200 (not blocked)`, r.status === 200, `got ${r.status}`)
    }
    const rDashAnon = await fetch(`${WEB}/dashboard`, { redirect: 'manual' })
    ok(
      'GET /dashboard unauthenticated redirects to /login',
      rDashAnon.status === 307 && (rDashAnon.headers.get('location') || '').includes('/login'),
      `status=${rDashAnon.status} loc=${rDashAnon.headers.get('location')}`,
    )
    const rDashRefreshOnly = await fetch(`${WEB}/dashboard`, {
      redirect: 'manual',
      headers: { Cookie: `mos_refresh_token=${encodeURIComponent(ownerRefresh2)}` },
    })
    ok(
      'GET /dashboard with refresh cookie alone is allowed through for client silent-refresh',
      rDashRefreshOnly.status === 200,
      `got ${rDashRefreshOnly.status}`,
    )
    const rInviteAuthed = await fetch(`${WEB}/invite/sample-token`, {
      redirect: 'manual',
      headers: { Cookie: `mos_access_token=${encodeURIComponent(ownerAccess2)}` },
    })
    ok(
      'GET /invite/:token when authenticated stays on invite page (200)',
      rInviteAuthed.status === 200,
      `got ${rInviteAuthed.status}`,
    )

    console.log('\n== 7. PLAYWRIGHT BROWSER FULL FLOW (NO LOCALSTORAGE TOKENS + INVITE + RESET UI) ==')
    let playwrightMod = null
    try {
      playwrightMod = require('playwright')
    } catch {
      console.log('  SKIP browser full flow (playwright not resolved from cwd)')
    }

    if (playwrightMod) {
      const channel = process.env.E2E_BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined)
      const browser = await playwrightMod.chromium.launch({ channel, headless: true })
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      const page = await ctx.newPage()
      page.setDefaultTimeout(30000)

      try {
        // Fresh user invited by owner via API, then signs up in browser via /invite/:token
        const uiInviteEmail = `fullflow.ui.${SUFFIX}@example.test`
        const invUi = await api('POST', '/members/invite', {
          token: regOwner.json?.data?.tokens?.accessToken,
          workspaceId: wsId,
          body: { email: uiInviteEmail },
        })
        const uiInviteToken =
          invUi.json?.data?.invitation?.token ?? invUi.json?.data?.inviteLink?.split('/').pop()

        await page.goto(`${WEB}/invite/${uiInviteToken}`)
        await page.waitForSelector('text=Sign in')
        ok('unauthenticated /invite/:token renders invite prompt', true)

        await page.click('text=Create account')
        await page.waitForURL(/\/register\?callbackUrl=/)
        await page.fill('#name', 'UI Invite User')
        await page.fill('#email', uiInviteEmail)
        await page.fill('#password', PASSWORD)
        await page.click('button[type="submit"]')

        await page.waitForURL(/\/tasks/, { timeout: 25000 })
        ok('register with callbackUrl accepts invite and routes Member role to /tasks', page.url().includes('/tasks'), page.url())

        await page.waitForSelector('text=Menu Utama', { timeout: 15000 })
        ok('sidebar renders Menu Utama with Indonesian core nav', (await page.locator('text=Menu Utama').count()) > 0 && (await page.locator('a[href="/projects"]', { hasText: 'Proyek' }).count()) > 0)
        const hiddenForMemberCount =
          (await page.locator('a[href="/dashboard"]').count()) +
          (await page.locator('a[href="/finance"]').count()) +
          (await page.locator('a[href="/roles"]').count())
        ok('sidebar hides Dashboard, Finance, and Roles for standard Member role', hiddenForMemberCount === 0, `hiddenCount=${hiddenForMemberCount}`)

        await page.setViewportSize({ width: 390, height: 844 })
        await page.click('button[aria-label="Buka navigasi"]')
        await page.waitForSelector('button[aria-label="Tutup menu"]', { timeout: 5000 })
        ok('mobile drawer opens on small viewport', true)
        await page.click('button[aria-label="Tutup menu"]')
        await page.setViewportSize({ width: 1280, height: 800 })

        const lsCheck = await page.evaluate(() => ({
          access: window.localStorage.getItem('mos_access_token'),
          refresh: window.localStorage.getItem('mos_refresh_token'),
          authStore: window.localStorage.getItem('mos-auth') || '',
        }))
        ok(
          'localStorage stores zero access/refresh tokens (httpOnly only)',
          lsCheck.access === null &&
            lsCheck.refresh === null &&
            !lsCheck.authStore.includes('accessToken') &&
            !lsCheck.authStore.includes('refreshToken'),
          JSON.stringify(lsCheck),
        )

        const browserCookies = await ctx.cookies()
        const accCookie = browserCookies.find((c) => c.name === 'mos_access_token')
        const refCookie = browserCookies.find((c) => c.name === 'mos_refresh_token')
        ok(
          'browser holds httpOnly mos_access_token & mos_refresh_token cookies',
          Boolean(accCookie?.httpOnly && refCookie?.httpOnly),
        )

        await page.click('button[aria-label="Sign out"]')
        await page.waitForURL(/\/login/, { timeout: 15000 })
        await page.waitForSelector('#email', { timeout: 10000 })
        await page.waitForTimeout(300)
        ok('sign out redirects to /login', page.url().includes('/login'), page.url())

        // Pre-invited user registers normally (without /invite/:token link) -> sees pending invite on /workspaces/new and joins cleanly
        const pendingEmail = `fullflow.pending.${SUFFIX}@example.test`
        await api('POST', '/members/invite', {
          token: regOwner.json?.data?.tokens?.accessToken,
          workspaceId: wsId,
          body: { email: pendingEmail },
        })
        await page.goto(`${WEB}/register`, { waitUntil: 'domcontentloaded' })
        await page.fill('#name', 'Pending Joiner')
        await page.fill('#email', pendingEmail)
        await page.fill('#password', PASSWORD)
        await page.click('button[type="submit"]')
        await page.waitForURL(/\/workspaces\/new/, { timeout: 20000 })
        await page.waitForSelector('text=Anda Punya Undangan Workspace', { timeout: 10000 })
        await page.click('button:has-text("Gabung")')
        await page.waitForURL(/\/tasks/, { timeout: 20000 })
        ok('newly registered user with pending invite joins workspace in 1 click via /home', true)

        const forbiddenHits = []
        const onResponse = (res) => {
          if (res.status() === 403 && res.url().includes('/api/')) forbiddenHits.push(res.url())
        }
        page.on('response', onResponse)
        await page.goto(`${WEB}/members`)
        await page.waitForSelector('text=FullFlow Owner', { timeout: 10000 })
        await page.waitForSelector('text=Pending Joiner', { timeout: 10000 })
        page.off('response', onResponse)
        const unknownCount = await page.locator('text=Unknown').count()
        const inviteBtnCount = await page.locator('button:has-text("Invite Member")').count()
        ok(
          '/members renders real member names/roles (no Unknown), hides Invite button for Member, and triggers zero 403 requests',
          unknownCount === 0 && inviteBtnCount === 0 && forbiddenHits.length === 0,
          `unknown=${unknownCount} inviteBtn=${inviteBtnCount} 403s=${JSON.stringify(forbiddenHits)}`,
        )

        await page.click('button[aria-label="Sign out"]')
        await page.waitForURL(/\/login/, { timeout: 15000 })
        await page.waitForSelector('#email', { timeout: 10000 })
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
        await page.waitForTimeout(300)

        await page.goto(`${WEB}/forgot-password`, { waitUntil: 'domcontentloaded' })
        await page.fill('#email', uiInviteEmail)
        await page.click('button[type="submit"]')
        await page.waitForSelector('text=Check your email')
        ok('/forgot-password submits and shows confirmation', true)

        await page.goto(`${WEB}/reset-password?token=sample&email=${encodeURIComponent(uiInviteEmail)}`)
        await page.waitForSelector('text=Set a new password')
        ok('/reset-password renders form with prefilled email/token', (await page.inputValue('#email')) === uiInviteEmail)

        await page.goto(`${WEB}/portal/${portalToken}`)
        await page.waitForSelector('text=Buka Portal')
        await page.fill('input[placeholder="PIN 4 digit"]', '4829')
        await page.click('button:has-text("Buka Portal")')
        await page.waitForSelector('text=Homepage UI Mockup', { timeout: 10000 })
        ok('public /portal/:token unlocks via UI PIN and shows deliverable', true)

        await page.click('button:has-text("Setujui (Approve)")')
        await page.waitForSelector('text=Disetujui', { timeout: 10000 })
        ok('client approval updates deliverable status in UI', true)

        await page.goto(`${WEB}/privacy`)
        await page.waitForSelector('text=PP No. 33 Tahun 2026')
        ok('/privacy renders UU PDP / PP 33/2026 compliance page', true)

        // Verify Mode Vertikal presets render in Settings (need to re-login as owner or open settings as current user)
        await page.goto(`${WEB}/login`)
        await page.fill('#email', ownerEmail)
        await page.fill('#password', PASSWORD)
        await page.click('button[type="submit"]')
        await page.waitForURL(/\/dashboard/, { timeout: 25000 })
        await page.waitForSelector('text=Perlu Perhatian', { timeout: 15000 })
        ok('3-zone dashboard renders Perlu Perhatian (RiskPanel)', true)
        await page.waitForSelector('text=Terlambat', { timeout: 10000 })
        ok('RiskPanel displays Indonesian overdue badge (Terlambat)', (await page.locator('text=Terlambat').count()) > 0)
        ok('dashboard renders Beban Tim & Aktivitas Terbaru', (await page.locator('text=Beban Tim').count()) > 0 && (await page.locator('text=Aktivitas Terbaru').count()) > 0)
        ok('dashboard surfaces Aktivitas Terbaru and Ringkasan AI directly without duplicating Tasks tabs', (await page.locator('text=Ringkasan AI').count()) > 0 && (await page.locator('text=Tugas Saya').count()) === 0)
        await page.waitForSelector('text=Progres Proyek Berjalan', { timeout: 15000 })
        ok('dashboard renders active project progress bar section', true)

        await page.goto(`${WEB}/members`)
        await page.waitForSelector('button:has-text("Atur Peran")', { timeout: 10000 })
        await page.click('button:has-text("Invite Member")')
        await page.waitForSelector('text=Undang Anggota (Invite Member)', { timeout: 10000 })
        await page.waitForSelector('text=Peran Awal (Role)', { timeout: 10000 })
        ok('Owner /members shows Atur Peran and Invite Modal exposes Role selector', true)
        await page.click('button:has-text("Batal")')

        await page.goto(`${WEB}/teams`)
        await page.waitForSelector('text=Divisi & Tim Kerja', { timeout: 10000 })
        await page.waitForSelector('text=Induk: Engineering Lead Squad', { timeout: 10000 })
        ok('/teams renders Divisi & Tim Kerja with optional parent hierarchy badge', true)

        await page.goto(`${WEB}/dashboard`)

        await page.waitForSelector('text=Perlu Persetujuan / Review Saya', { timeout: 10000 })
        await page.waitForSelector('text=Deliverable Ready For Lead Review', { timeout: 10000 })
        await page.waitForSelector('text=Target & Goals Aktif', { timeout: 10000 })
        ok('dashboard renders Lead Review queue and Active Goals cards', true)

        await page.waitForSelector('[data-testid="notification-badge"]', { timeout: 10000 })
        await page.click('button[aria-label="Notifikasi"]')
        await page.waitForSelector('text=Perlu Review: Deliverable Ready For Lead Review', { timeout: 10000 })
        await page.click('button:has-text("Tandai dibaca")')
        await page.waitForSelector('[data-testid="notification-badge"]', { state: 'detached', timeout: 10000 })
        ok('topbar notification bell shows unread badge, popover, and marks notifications read', true)

        await page.goto(`${WEB}/goals`)
        await page.waitForSelector('text=Target & Goals', { timeout: 10000 })
        await page.waitForSelector('text=Deliver Website Redesign On Time', { timeout: 10000 })
        await page.waitForSelector('text=Selaras dgn:', { timeout: 10000 })
        ok('/goals renders aligned targets and resolved owner/parent badges', true)

        await page.goto(`${WEB}/projects/${projectId}`)
        await page.waitForSelector('[data-testid="sidebar-project-shortcuts"]', { timeout: 10000 })
        await page.waitForSelector('[data-testid="sidebar-project-shortcuts"] >> text=Client Website Redesign', { timeout: 10000 })
        ok('sidebar auto-expands scrollable project shortcuts when inside a project', true)
        await page.waitForSelector('text=Shortcut Kalender & Tenggat Terdekat', { timeout: 15000 })
        await page.waitForSelector('text=Target & OKR Proyek', { timeout: 10000 })
        const tabListClass = await page.locator('[role="tablist"]').first().getAttribute('class')
        ok('project detail tablist renders slim underline border-b tabs', Boolean(tabListClass && tabListClass.includes('border-b')), String(tabListClass))
        await page.waitForSelector('text=Shortcut Docs Penting', { timeout: 10000 })
        await page.waitForSelector('text=Catatan Penting (Pinned Notes)', { timeout: 10000 })
        await page.waitForSelector('text=Kickoff Notes', { timeout: 10000 })
        await page.waitForSelector('text=Scope locked', { timeout: 10000 })
        await page.waitForSelector('button:has-text("Atur Status Board")', { timeout: 10000 })
        await page.waitForSelector(`a[href^="/docs/${linkedDocId}"]:has-text("SOP Kickoff E2E")`, {
          timeout: 10000,
        })
        const mainBackCount = await page.locator('main a[href="/projects"]').count()
        ok('project detail Operasional shows full board + calendar shortcut, pinned notes, docs shortcuts, and no back button', mainBackCount === 0, `backCount=${mainBackCount}`)

        await page.click('button[role="tab"]:has-text("Kalender")')
        await page.waitForSelector('text=Kalender Operasional Proyek', { timeout: 10000 })
        ok('project Kalender tab renders full-width schedule calendar cleanly', true)

        await page.click('button[role="tab"]:has-text("RAB & Termin")')
        await page.waitForSelector('text=RAB & Termin Proyek', { timeout: 10000 })
        await page.waitForSelector('text=250.000.000', { timeout: 10000 })
        ok('project RAB & Termin tab renders budget card with formatted IDR values', true)

        await page.click('button[role="tab"]:has-text("Dokumen")')
        await page.waitForSelector('text=Dokumen Proyek', { timeout: 10000 })
        await page.click('button[role="tab"]:has-text("Catatan")')
        await page.waitForSelector('text=Catatan Proyek', { timeout: 10000 })
        await page.click('button[role="tab"]:has-text("Operasional")')
        ok('project Dokumen & Catatan tabs switch cleanly inside project detail', true)

        await page.click('button:has-text("New Task")')
        await page.waitForSelector('text=Buat Tugas Baru', { timeout: 10000 })
        await page.waitForSelector('text=Dokumen Terkait (Related Docs)', { timeout: 10000 })
        ok('New Task dialog exposes Related Docs and Doc Mention description editor', true)
        await page.click('button:has-text("Batal")')

        await page.goto(`${WEB}/projects`)
        await page.click('button:has-text("New Project")')
        await page.waitForSelector('text=Buat Proyek Baru', { timeout: 10000 })
        await page.waitForSelector('text=Mulai dari Template', { timeout: 10000 })
        await page.waitForSelector('button:has-text("Proyek Internal")', { timeout: 10000 })
        ok('New Project modal renders vertical templates, Client/Internal toggle, and Related Docs', true)
        await page.click('button:has-text("Batal")')

        await page.goto(`${WEB}/tasks?pov=manager`)
        await page.waitForSelector('text=Monitoring Per Tim', { timeout: 15000 })
        await page.waitForSelector('text=Antrean Review', { timeout: 10000 })
        ok('/tasks manager view renders team monitoring and inline maintenance table', true)

        await page.click('button:has-text("Jadwal & Papan")')
        await page.waitForSelector('text=Kalender & Jadwal Tugas', { timeout: 10000 })
        await page.waitForSelector('button:has-text("Ringkas")', { timeout: 10000 })
        ok('/tasks team view highlights execution list/kanban alongside schedule calendar', true)

        await page.click('button:has-text("Semua Tim")')
        await page.waitForSelector('button:has-text("Overdue wireframe delivery")', { timeout: 10000 })
        await page.click('button:has-text("Overdue wireframe delivery")')
        await page.waitForSelector('text=Detail Tugas', { timeout: 10000 })
        await page.waitForSelector('text=Zona Berbahaya', { timeout: 10000 })
        ok('TaskDetail side-peek opens with sync status badge and guarded Zona Berbahaya', true)
        await page.keyboard.press('Escape')

        await page.goto(`${WEB}/settings`)
        await page.click('button:has-text("Workspace")')
        await page.waitForSelector('text=Paket & Kuota Workspace', { timeout: 10000 })
        ok('settings workspace tab renders Paket & Kuota Workspace card', true)
        await page.click('button:has-text("Modules")')
        await page.waitForSelector('text=Sembunyikan atau tampilkan fitur opsional di sidebar', { timeout: 10000 })
        const modeCardsCount = await page.locator('text=Mode Vertikal').count()
        ok('settings modules tab renders clean module switches without Mode Vertikal card', modeCardsCount === 0)

        // Template Role on /roles
        await page.goto(`${WEB}/roles`)
        await page.click('button:has-text("New Role")')
        await page.waitForSelector('text=Template Role', { timeout: 10000 })
        await page.click('button:has-text("+ Finance / QS")')
        await page.click('button:has-text("Create Role")')
        await page.waitForSelector('text=Finance / QS', { timeout: 10000 })
        ok('/roles creates Finance / QS role cleanly via template button', true)

        // Cross-project Finance & RAB overview (/finance)
        await page.goto(`${WEB}/finance`)
        await page.waitForSelector('text=Keuangan, RAB & Termin Lintas Proyek', { timeout: 10000 })
        await page.waitForSelector('text=Total Nilai Kontrak / RAB', { timeout: 10000 })
        await page.waitForSelector('text=250.000.000', { timeout: 10000 })
        await page.waitForSelector('text=75.000.000', { timeout: 10000 })
        await page.click('button:has-text("Catat Termin")')
        await page.waitForSelector('input[placeholder="Nilai RAB (Rp)"]', { timeout: 10000 })
        await page.click('button:has-text("Simpan")')
        await page.waitForSelector('button:has-text("Catat Termin")', { timeout: 10000 })
        ok('/finance renders cross-project RAB & Termin summary and inline termin editor', true)

        // Smart Landing (/home) -> Finance user auto-lands on /finance
        const ownerToken = regOwner.json?.data?.tokens?.accessToken
        const pendingLoginRes = await api('POST', '/auth/login', {
          body: { email: pendingEmail, password: PASSWORD },
        })
        const pendingUserId = pendingLoginRes.json?.data?.user?.id
        const listMembersRes = await api('GET', '/members', { token: ownerToken, workspaceId: wsId })
        const listRolesRes = await api('GET', '/roles', { token: ownerToken, workspaceId: wsId })
        const pendingMember = (listMembersRes.json?.data || []).find(
          (m) => m.profileId === pendingUserId || m.profile?.email === pendingEmail,
        )
        const financeRole = (listRolesRes.json?.data || []).find(
          (r) => r.name === 'Finance / QS',
        )
        if (pendingMember && financeRole) {
          const assignFinRes = await api('POST', `/members/${pendingMember.id}/roles/${financeRole.id}`, {
            token: ownerToken,
            workspaceId: wsId,
          })
          ok('API assigns Finance / QS role to member', assignFinRes.res.status === 200 || assignFinRes.res.status === 201, `status=${assignFinRes.res.status}`)

          await page.click('button[aria-label="Sign out"]')
          await page.waitForURL(/\/login/, { timeout: 15000 })
          await page.waitForSelector('#email', { timeout: 10000 })
          await page.waitForTimeout(200)
          await page.fill('#email', pendingEmail)
          await page.fill('#password', PASSWORD)
          await page.click('button[type="submit"]')
          await page.waitForURL(/\/finance/, { timeout: 25000 })
          await page.waitForSelector('text=Keuangan, RAB & Termin Lintas Proyek', { timeout: 10000 })
          ok('Smart Landing (/home) routes Finance / QS user directly to /finance after login', true)
        } else {
          ok('Smart Landing (/home) Finance setup lookup', false, `pendingMember=${!!pendingMember} financeRole=${!!financeRole}`)
        }
      } finally {
        await browser.close()
      }
    }
  }

  console.log(`\nFULL-FLOW E2E: ${passed} passed, ${failed} failed`)
  if (failed > 0) {
    console.error('FAILURES:\n  - ' + failures.join('\n  - '))
    process.exit(1)
  }
}

main().catch((e) => {
  console.error('FULL-FLOW E2E ERROR:', e)
  process.exit(1)
})
