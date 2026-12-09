// Builds the C.A. guide (Word). Pictures come from tests/mock/guide_shots.py and annotate.py:
//   PICS=/tmp/guide-pics OUT=/tmp/guide-out node tools/guide/build_guide.js   (needs: npm install docx)
// Then make the PDF with LibreOffice: soffice --headless --convert-to pdf <docx>
const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, BorderStyle, LevelFormat, Header, Footer, PageNumber, PageBreak } = require('docx');
const sizeOf = (p) => { const b = fs.readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

const IMG = (process.env.PICS || '/tmp/guide-pics').replace(/\/?$/, '/');
const OUTDIR = process.env.OUT || '/tmp/guide-out';
const DOCK = path.join(__dirname, 'dock_icon.png');
const FONT = 'Arial';
const W = 624; // 6.5 in at 96 px per inch

function img(name, maxW = W) {
  const file = name.indexOf('/') >= 0 ? name : IMG + name;
  const { w, h } = sizeOf(file);
  const width = Math.min(maxW, W);
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 }, keepNext: true,
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width, height: Math.round(width * h / w) },
      altText: { title: name, description: 'Screenshot with numbered arrows', name } })] });
}
const p = (t, o = {}) => new Paragraph({ spacing: { after: 100 }, ...o, children: [].concat(t).map(x => typeof x === 'string' ? new TextRun(x) : x) });
const b = (t) => new TextRun({ text: t, bold: true });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
let numRef = 0;
const refs = [];
function steps(items) {
  const ref = 'steps' + (numRef++); refs.push(ref);
  return items.map(t => new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 80 }, children: [].concat(t).map(x => typeof x === 'string' ? new TextRun(x) : x) }));
}
function box(kind, text) {
  const fill = kind === 'CAUTION' ? 'FDE9E7' : 'E8F0FE';
  const border = { style: BorderStyle.SINGLE, size: 6, color: kind === 'CAUTION' ? 'C0392B' : '1A73E8' };
  return new Table({ width: { size: 9360, type: WidthType.DXA }, columnWidths: [9360], rows: [new TableRow({ cantSplit: true, children: [new TableCell({
    width: { size: 9360, type: WidthType.DXA }, shading: { fill, type: ShadingType.CLEAR, color: 'auto' },
    borders: { top: border, bottom: border, left: border, right: border }, margins: { top: 100, bottom: 100, left: 140, right: 140 },
    children: [new Paragraph({ children: [new TextRun({ text: kind + ': ', bold: true }), new TextRun(text)] })] })] })] });
}
const gap = () => new Paragraph({ spacing: { after: 60 }, children: [] });

function table(rows, widths) {
  const total = widths.reduce((a, c) => a + c, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BBBBBB' };
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: rows.map((r, i) => new TableRow({ tableHeader: i === 0,
    children: r.map((c, j) => new TableCell({ width: { size: widths[j], type: WidthType.DXA }, borders: { top: border, bottom: border, left: border, right: border },
      shading: i === 0 ? { fill: 'EDE9FE', type: ShadingType.CLEAR, color: 'auto' } : undefined, margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ children: [new TextRun({ text: c, bold: i === 0 })] })] })) })) });
}

const body = [
  new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Group Notes in LightningStep')] }),
  p([b('Cheat sheet and how-to guide: "for C.A." and "Review & sign"')]),
  p('CrossHope C.A. Tools and LS Forms 2.5.12. December 2026. The pictures show a practice copy with made-up patients.'),
  h1('Cheat sheet'),
  h2('Where the buttons are'),
  p([b('The C.A.: '), 'the purple for C.A. button is in the middle of the dark bar at the top of every LightningStep page, next to Search.']),
  img('c01_ca_button.png'),
  p([b('Connie: '), 'her buttons are at the bottom right of every page. Her for C.A. button is above the row.']),
  img('c08_connie_buttons.png', 420),
  table([
    ['Number', 'Button', 'Who uses it', 'What it does'],
    ['1', 'for C.A.', 'The clinical assistant', 'Runs the day\'s group in three steps: attendance, one group note for everyone, individual notes. It saves the notes. It does not sign them.'],
    ['2', 'Review & sign', 'Connie', 'Finds the group notes that are not signed for one day or for the last 30 days. Shows each note to read. Connie signs each note.'],
  ], [1100, 1500, 1800, 4960]),
  gap(),
  h2('The three steps of "for C.A."'),
  table([
    ['Step', 'You do this', 'LightningStep does this'],
    ['1. Attendance', 'Click Everyone here. Click Who wasn\'t there? and tap each person who was absent. Click Save attendance.', 'Makes a group note for each person. Counts the day for billing. Absent takes the day off the census.'],
    ['2. Group note', 'Write the topic, the summary and the group note one time. Write one line for each patient. Each box saves when you click out of it. Look for the green Saved bar. Yellow box: see Part A, step 2.', 'Puts the same group text in every note. Adds each patient\'s line, participation and objectives.'],
    ['3. Individual notes', 'Click Start individual note one time for each patient who needs one.', 'Opens a new Individual Note with the date of the group.'],
  ], [1700, 3830, 3830]),
  gap(),
  box('CAUTION', 'The C.A. never ticks Sign and Lock. Connie reads and signs every note.'),
  new Paragraph({ children: [new PageBreak()] }),

  h1('Part A. "for C.A.": how to run the day\'s group'),
  h2('Open LightningStep'),
  ...steps([
    'Click the yellow lightning bolt in the Dock at the bottom of the screen. The same icon is on the Desktop.',
    'LightningStep opens in Chrome.',
  ]),
  img(DOCK, 230),
  box('NOTE', 'Use the lightning bolt or Chrome. Safari does not have the for C.A. button. If LightningStep shows the sign-in page, speak to Mendy.'),
  h2('Before you start'),
  ...steps([
    'Click the purple for C.A. button in the middle of the dark bar at the top of the page. The box opens below the button.',
    'Make sure that the day and the program (PHP or IOP) are correct.',
  ]),
  box('NOTE', 'If you scrolled down the page, scroll back to the top to see the button.'),
  gap(),
  box('NOTE', 'The box stays on the screen while you work. If you click a link in LightningStep or the page reloads, the box comes back in a moment on the same day, program and step. The text that you typed comes back and saves. To close the box, click X. The for C.A. button does not close the box.'),
  gap(),
  box('CAUTION', 'If the box says that there are two groups for the day, stop. Do not mark anyone. Tell Mendy which group to keep.'),
  h2('If there is no group for today'),
  img('c09_make.png', 520),
  ...steps([
    [b('Make today\'s group. '), 'Click this button one time. Read the question, then click OK. The box stays open while LightningStep makes the group.'],
  ]),
  img('c10_made.png', 400),
  ...steps([
    [b('Group is made. '), 'The green message shows that the group is made. Mark who was here below.'],
  ]),
  box('NOTE', 'You can make a group for today only. For a past day, speak to Mendy. The person who is signed in becomes the provider of the group. Use Connie\'s login, so that Connie can sign the notes.'),
  gap(),
  box('CAUTION', 'If a red message says "Don\'t click Make again. Tell Mendy", stop. Do not click Make again. Tell Mendy. If the message says that you are signed out, ask Mendy to sign in. Then click Check again.'),
  new Paragraph({ children: [new PageBreak()] }),
  h2('Step 1. Attendance'),
  img('c02_attendance.png'),
  ...steps([
    [b('Day, PHP or IOP. '), 'Pick the day of the group. Then click PHP or IOP.'],
    [b('Everyone here. '), 'Click this button to mark all patients as here.'],
    [b('Who wasn\'t there? '), 'Click this button to see a name button for each patient.'],
    [b('Name button. '), 'Tap the name of each patient who was absent. Pick Absent excused or Absent unexcused in the list.'],
    [b('Save attendance. '), 'Click this button. Read the names in the message, then click OK.'],
  ]),
  box('NOTE', 'The list shows only the patients on the census of that program for that day. The tool does not pick a person for you. The count at the bottom shows the people that are not picked yet.'),
  gap(),
  box('CAUTION', 'Absent takes the day out of billing. If a day shows "Billed", do not change it. Tell Malky and Mendy.'),
  new Paragraph({ children: [new PageBreak()] }),
  h2('Step 2. Group note'),
  p('You write the group part one time. The tool puts it in the note of each patient.'),
  img('c03_groupnote.png', 330),
  ...steps([
    [b('Topic or focus. '), 'Type the topic of the group.'],
    [b('Overall summary of session. '), 'Type a short summary of the group.'],
    [b('Group note. '), 'Type what the group did. This text goes into the note of each patient.'],
    [b('Saved bar. '), 'This bar stays at the top of the panel. Each box saves to LightningStep when you click out of it. Green "Saved to LightningStep" shows the time of the last save. Red "Not saved" tells you what to do.'],
    [b('Participation. '), 'Pick the participation of each patient. Active/Engaged is the default.'],
    [b('Patient line. '), 'Type one line about how the patient took part and responded.'],
    [b('Treatment plan objectives. '), 'Tick each objective that the group addressed for this patient. It saves when you tick it. After the save, the box shows "saved on the note".'],
    [b('Save now and go to step 3. '), 'Click this button when all the boxes are done. It saves everything one more time and opens step 3.'],
  ]),
  box('NOTE', 'Patients who were absent get the absence line, Participation N/A and no treatment plan objectives. If you change Absent to Here, or Here to Absent, the tool changes the text of the note. For Absent, it also takes the objectives off.'),
  gap(),
  box('NOTE', 'If the tool wrote the note before, the boxes show the text of the note now. Change the text and save again. If a person wrote the note, the tool shows that text and keeps it. To replace it, tick "Replace it with the group note above".'),
  gap(),
  box('CAUTION', 'A note that is signed is not changed. Speak to Connie if a signed note is wrong. If a note is set up for the other program (PHP or IOP), the tool does not change it. Tell Mendy.'),
  gap(),
  box('NOTE', 'You do not need to click a save button. Each box saves when you click out of it. If you close the panel, it saves first. If the bar is red ("Not saved"), read the message and click Save now. Do not close the Chrome tab while the bar says "Saving". If Chrome asks "Leave site?", click Cancel and wait for the green Saved bar.'),
  gap(),
  h2('If another person changed a note'),
  p('The tool does not write over a change that another person made. A yellow box shows who changed the note and when. The tool did not save your change for that note.'),
  img('c11_yellow.png'),
  ...steps([
    [b('Load their version. '), 'Click this button to see the text of the other person in the boxes. Then make your change again, if necessary.'],
    [b('Keep mine (replace theirs). '), 'Click this button only if your text is correct. The tool puts back only the part that you changed.'],
  ]),
  box('NOTE', 'If you are not sure which text is correct, speak to Connie before you click.'),
  gap(),
  h2('Step 3. Individual notes'),
  img('c04_individual.png'),
  ...steps([
    [b('Start individual note. '), 'Click this button one time for each patient who needs an individual note.'],
    'The note opens in a new tab. A purple bar shows the name of the patient and the date of the group.',
    'Pick the Service. The code must agree with the time of the session.',
    'Write the note. Then click SAVE.',
  ]),
  box('CAUTION', 'Each click makes a new note. Click one time only. After the click, the button changes to "Open the note I started".'),
  gap(),
  box('CAUTION', 'Do not tick Sign and Lock. Connie signs the note.'),
  new Paragraph({ children: [new PageBreak()] }),

  h1('Part B. "Review & sign": for Connie'),
  p('Use this button to read and sign the group notes that are not signed. You can do one day, or catch up on the last 30 days. Review & sign is in Connie\'s row of buttons at the bottom right (number 2 in the cheat sheet).'),
  h2('Find the notes'),
  img('c05_review_list.png', 560),
  ...steps([
    [b('One day. '), 'Pick the day. Then pick Both, PHP or IOP in the list.'],
    [b('All unsigned. '), 'Click this to find every note that is not signed in the last 30 days.'],
    [b('Find notes. '), 'Click this button. The list shows each note that is not signed.'],
    [b('Start reviewing. '), 'Click this button to see the first note.'],
  ]),
  box('NOTE', 'A red label shows a problem: EMPTY (no group text), NO LINE (no patient line) or NO PARTICIPATION. SAYS ABSENT or SAYS PRESENT means that the text does not agree with the attendance. OBJECTIVES ON ABSENT means that the patient was absent, but the note shows treatment plan objectives.'),
  h2('Read and sign each note'),
  img('c06_review_note.png', 560),
  ...steps([
    [b('Read it again. '), 'If you changed the note in LightningStep, click this button before you sign.'],
    [b('Skip. '), 'Go to the next note without signing.'],
    [b('Sign and lock, next. '), 'Read the full note first. Then click this button. The tool signs the note and shows the next note.'],
  ]),
  box('NOTE', 'To change a note, click Open note in LightningStep. Make the change and save. Then click Read it again.'),
  gap(),
  box('CAUTION', 'If a note changed in the last 15 minutes, a yellow warning shows. Possibly the C.A. did not complete the note. Skip it and come back later, or speak to the C.A. If you click Sign, the tool asks you first.'),
  h2('When the tool stops you'),
  img('c07_review_flag.png', 540),
  p('The Sign button is gray when a note has a problem. A red sentence tells you why.'),
  ...steps([
    'For EMPTY or NO PARTICIPATION, open the note in LightningStep and complete it. Then click Read it again.',
    'For NO LINE, add the patient line. Or tick "Sign anyway, the line isn\'t needed" if the note is complete.',
    'For SAYS ABSENT or SAYS PRESENT, do not sign. Ask the C.A. to open step 2 for that day and click Save now.',
    'For OBJECTIVES ON ABSENT, do not sign. Ask the C.A. to open step 2 for that day and click Save now. This takes the objectives off. Or open the note in LightningStep and remove them.',
  ]),
  box('CAUTION', 'There is no "sign all" button. Read each note before you sign it.'),
  gap(),
  p('At the end, the tool shows how many notes you signed, skipped or could not sign, with a link to each note.'),
  h1('Who to ask'),
  table([
    ['Question', 'Ask'],
    ['A button does not show, or a message is red', 'Mendy'],
    ['LightningStep shows the sign-in page', 'Mendy'],
    ['Two groups for the same day', 'Mendy'],
    ['Make says "Don\'t click Make again"', 'Mendy'],
    ['A yellow box, and you are not sure which text is correct', 'Connie'],
    ['A billed day must change', 'Malky and Mendy'],
    ['A signed note is wrong', 'Connie'],
  ], [6360, 3000]),
];

const doc = new Document({
  creator: 'CrossHope', title: 'Group Notes in LightningStep: for C.A. and Review & sign',
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 44, bold: true, color: '4C1D95' }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true, color: '6B21A8' }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 26, bold: true, color: '111111' }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: refs.map(r => ({ reference: r, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] })) },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1440, right: 1440 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'CrossHope: Group Notes (for C.A. and Review & sign)', size: 18, color: '666666' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 18, color: '666666' })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(buf => { fs.mkdirSync(OUTDIR, { recursive: true }); fs.writeFileSync(path.join(OUTDIR, 'CrossHope Group Notes Guide - for CA and Review and Sign.docx'), buf); console.log('ok'); });
