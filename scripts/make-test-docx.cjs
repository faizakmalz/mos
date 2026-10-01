const { Document, Packer, Paragraph, TextRun } = require('C:/fz/project/MOSApp/node_modules/docx');
const fs = require('fs');
const d = new Document({
  sections: [{ children: [new Paragraph({ children: [new TextRun('Uploaded content test')] })] }],
});
Packer.toBuffer(d).then((b) => {
  fs.writeFileSync('C:/Users/HYPEAM~1/AppData/Local/Temp/opencode/upload-test.docx', b);
  console.log('wrote', b.length);
});