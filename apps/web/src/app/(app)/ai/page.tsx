'use client'
import { useState, useRef, useEffect } from 'react'
import { Bot, Send, Plus, Sparkles, MessageSquare } from 'lucide-react'
import { useAiConversations, useConversationMessages, useSendMessage, useWorkspaceSummary } from '@/hooks/use-ai'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Avatar } from '@/components/ui/avatar'
import { useAuthStore } from '@/stores/auth.store'
import { cn } from '@/lib/utils'

interface Message {
  role: 'user' | 'assistant'
  content: string
  id: string
}

export default function AiPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [conversationId, setConversationId] = useState<string | undefined>()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const user = useAuthStore((s) => s.user)
  const sendMessage = useSendMessage()
  const { data: summary, isLoading: summaryLoading } = useWorkspaceSummary()
  const { data: conversations, isLoading: convLoading } = useAiConversations()
  const { data: historyMessages, isLoading: historyLoading } = useConversationMessages(conversationId)

  useEffect(() => {
    if (historyMessages && !historyLoading) {
      setMessages(
        historyMessages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content, id: m.id })),
      )
    }
  }, [historyMessages, historyLoading])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = () => {
    if (!input.trim() || sendMessage.isPending) return
    const content = input.trim()
    setInput('')

    setMessages((prev) => [...prev, { role: 'user', content, id: Date.now().toString() }])

    sendMessage.mutate(
      { content, conversationId },
      {
        onSuccess: (data) => {
          setConversationId(data.conversation.id)
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: data.assistantMessage.content, id: data.assistantMessage.id },
          ])
        },
      },
    )
  }

  const startNewChat = () => {
    setMessages([])
    setConversationId(undefined)
  }

  const openConversation = (id: string) => {
    setConversationId(id)
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Conversation history */}
      <Card className="w-60 shrink-0 overflow-auto">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            Conversations
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <Button variant="outline" size="sm" className="w-full mb-2" onClick={startNewChat}>
            <Plus className="h-3 w-3 mr-1" />New Chat
          </Button>
          {convLoading ? (
            <Spinner size="sm" className="mx-auto" />
          ) : (conversations?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">No conversations yet</p>
          ) : (
            conversations?.map((c) => (
              <button
                key={c.id}
                onClick={() => openConversation(c.id)}
                className={cn(
                  'w-full rounded-md px-3 py-2 text-left text-sm transition-colors',
                  conversationId === c.id
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'hover:bg-accent',
                )}
              >
                <p className="truncate">{c.title ?? 'Untitled'}</p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(c.createdAt).toLocaleDateString()}
                </p>
              </button>
            ))
          )}
        </CardContent>
      </Card>

      {/* Chat */}
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold">AI Assistant</h1>
            <p className="text-sm text-muted-foreground">Ask about your organization</p>
          </div>
          <Button variant="outline" size="sm" onClick={startNewChat}>
            <Plus className="h-4 w-4 mr-1" />New Chat
          </Button>
        </div>

        <Card className="flex flex-1 flex-col overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3 text-muted-foreground">
                <Bot className="h-12 w-12 opacity-30" />
                <p className="text-sm">Ask me anything about your workspace — projects, tasks, team performance, or get recommendations.</p>
              </div>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                {msg.role === 'assistant' && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 shrink-0">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div className={cn(
                  'max-w-[75%] rounded-lg px-4 py-2 text-sm',
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground',
                )}>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
                {msg.role === 'user' && <Avatar name={user?.name} size="sm" className="shrink-0" />}
              </div>
            ))}
            {sendMessage.isPending && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 shrink-0">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
                <div className="bg-muted rounded-lg px-4 py-3">
                  <Spinner size="sm" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Input
                placeholder="Ask about projects, tasks, team performance..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
                className="flex-1"
              />
              <Button onClick={handleSend} disabled={!input.trim() || sendMessage.isPending} size="icon">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Summary Panel */}
      <Card className="w-72 shrink-0 overflow-auto">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Weekly Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          {summaryLoading ? (
            <Spinner className="mx-auto" />
          ) : (
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {summary?.summary ?? 'No summary available. Add OPENAI_API_KEY to enable AI features.'}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
