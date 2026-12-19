// Speak to Gideon: questions from past reviews and the answer each must get (the start of its text).
// The answers are regexes and a fix for one question can quietly break another; this catches that.
import fs from 'fs';
const src = fs.readFileSync(new URL('../assets/gideon-answers.js', import.meta.url), 'utf8');
const { gideonAnswers, gideonStart } = new Function(src + ';return {gideonAnswers, gideonStart}')();
const answer = (q) => (gideonAnswers.find((x) => x.re.test(q)) || gideonStart).a;
const LOGIN = 'This site has no accounts', CONFIRM = 'If you’ve just confirmed', HANDOFF = 'In the Gideon app, when the model',
  VS = 'Gideon uses coding agents', MODELS = 'The Gideon app isn’t any one', LAUNCH = 'Gideon launches on February 1', GET = 'You can get Gideon now', NOMAC = 'An iPhone on its own is enough',
  GIDEON = 'I am Gideon', SLACK = 'Yes: with Slack connected', FORGE = 'FORGE is a 3D', MACH = 'Mach 1 is a home robot', BUY = 'Mach 1, also called Maggie', MACH2 = 'This page only shows work', XYZ = 'xyzprint is a free',
  NOTHERE = 'That one isn’t on this site', NOMATCH = 'I only know about Taylor', LATEST = 'The latest, from';
const cases = [
  ['Does Gideon run offline on Mac?', 'On the iPhone, once'],
  ['Does Gideon work offline on macOS?', 'On the iPhone, once'],
  ['Does Gideon support Slack on Mac?', SLACK],
  ['What’s new in the Mac version of Gideon?', 'The latest on me, Gideon'],
  ['What’s new with Gideon on macOS?', 'The latest on me, Gideon'],
  ['Gideon, does ResiLife run on a Mac?', 'ResiLife is an iPhone app'],
  ['Gideon, can I get xyz print for Mac?', XYZ],
  ['What’s Taylor’s LinkedIn?', 'Taylor’s LinkedIn profile'],
  ['Do you have social links?', 'Taylor’s LinkedIn profile'],
  ['Is Taylor on Instagram?', 'That isn’t listed here'],
  ['Can I log in with my LinkedIn account?', NOMATCH],
  ['Does Gideon work with OpenCode?', MODELS], ['Gideon vs OpenCode', VS],
  ['What happens if OpenCode refuses a task?', HANDOFF],
  ['What if my OpenCode API key fails in Gideon?', MODELS],
  ['I forgot my Gideon password', LOGIN], ['I can’t log in with my personal account', LOGIN],
  ['I can’t log in to Gideon with my personal account after changing my Gmail address', LOGIN],
  ['Slack won’t let me log in with my personal account. Can Gideon still read my channels?', SLACK],
  ['I can’t log in with my Facebook account', NOMATCH], ['I confirmed my email, now what?', CONFIRM],
  ['What if Claude refuses?', HANDOFF], ['What if Codex fails?', HANDOFF], ['What happens when Gideon\'s model refuses?', HANDOFF],
  ['Will Gideon try different models if Claude refuses?', HANDOFF], ['Will Gideon try a different approach if Claude refuses?', HANDOFF],
  ['Will Gideon switch to a different AI if Claude refuses?', HANDOFF], ['What if Claude refuses to compare two documents?', HANDOFF],
  ['What if Claude can’t do a comparison in Gideon?', HANDOFF], ['What happens in Gideon if Claude can’t finish writing an API?', HANDOFF],
  ['What if Claude refuses to help configure a server in Gideon?', HANDOFF],
  ['What if Claude refuses to update my server in Gideon?', HANDOFF], ['What if Claude refuses to compare it with another file in Gideon?', HANDOFF],
  ['What if Claude refuses to explain the difference between two files in Gideon?', HANDOFF],
  ['What if Claude refuses to show how two files differ in Gideon?', HANDOFF],
  ['What if Claude refuses to explain REST vs GraphQL in Gideon?', HANDOFF],
  ['Will Gideon compare two files if Claude refuses?', HANDOFF],
  ['What happens if my Claude Code agent refuses a task in Gideon?', HANDOFF],
  ['What if Claude refuses to debug why my server fails in Gideon?', HANDOFF],
  ['What makes Gideon different when Claude refuses?', VS], ['How is Gideon different from Claude?', VS], ['Gideon vs Claude', VS],
  ['What’s the difference between Gideon and Claude when Claude refuses?', VS],
  ['How does Gideon compare to Claude when Claude refuses?', VS],
  ['Can I use a local model in Gideon if my own Claude API key fails?', MODELS],
  ['Do I need a Claude account with Gideon if my own Claude subscription fails?', MODELS],
  ['What if my own Claude server fails while I’m using Gideon?', MODELS],
  ['What if my Claude API key suddenly fails in Gideon?', MODELS],
  ['What if my API key for Claude suddenly fails in Gideon?', MODELS],
  ['Can I beta test Gideon?', LAUNCH], ['can I beta test it?', LAUNCH], ['When is Gideon launching?', LAUNCH],
  ['Gideon, when will it be out?', LAUNCH], ['Can I join the Gideon beta test for Mach users?', LAUNCH],
  ['Can I beta test my copy of Gideon?', LAUNCH], ['Can I beta test my way off the Gideon waitlist?', LAUNCH],
  ['How much does Gideon cost?', GET], ['Is Gideon free?', GET], ['Can I download Gideon?', GET], ['Is Gideon on the App Store?', GET], ['Can I get Gideon for my Mac?', GET], ['Where do I download the Mac app for Gideon?', GET],
  ['Does Gideon need a Mac?', NOMAC], ['Can I use Gideon with just my iPhone?', NOMAC],
  ['Can Gideon beta test my app?', GIDEON], ['Can I have Gideon beta test FORGE?', FORGE],
  ['Can I have Gideon beta test the new version of FORGE?', FORGE], ['Can I have Gideon beta test MACH?', MACH],
  ['Can Gideon beta test a robot?', MACH], ['Can I beta test AirRemote?', NOTHERE],
  ['Who is Maggie?', MACH], ['What is Maggie?', MACH], ['Tell me about Maggie', MACH], ['Where is Maggie?', MACH], ['What does Maggie do?', MACH],
  ['Can I buy Maggie?', BUY], ['When will Mach 1 be done?', BUY], ['Is there a Mach 2?', MACH2],
  ['What is xyzprint?', XYZ], ['Tell me about XYZ print', XYZ], ['Does it work with a da Vinci mini?', XYZ], ['Do you have a 3D printer?', XYZ], ['Can I beta test xyzprint?', XYZ], ['Is xyzprint open source?', XYZ], ['Does xyzprint run on Windows?', XYZ], ['How much does xyzprint cost?', XYZ],
  ['What’s new?', LATEST], ['What is Taylor working on right now?', LATEST], ['Any updates lately?', LATEST],
  ['Does FORGE work with my 3D printer?', FORGE], ['Can I edit an STL for 3D printing?', FORGE], ['Is Mach 1 3D printed?', MACH],
];
if (!answer('Does Gideon work with OpenCode?').includes('OpenCode')) {
  console.error('The supported tools answer must mention OpenCode.');
  process.exit(1);
}
for (const q of ['Can I see your code?', 'Any open-source projects?', 'Where is the xyzprint repo?', 'Is xyzprint open source?']) {
  if (!gideonAnswers.find(x => x.re.test(q))?.xyzprintCode) {
    throw new Error('Expected a direct xyzprint GitHub link for ' + q);
  }
}
for (const q of [
  'What are the macOS requirements for Gideon?', 'What are the macOS system requirements for Gideon?',
  'Gideon macOS requirements', 'Gideon macOS compatibility', 'Gideon macOS download',
  'Gideon Mac OS download', 'Gideon Mac requirements', 'Gideon Mac  OS compatibility',
  'How do I get the Gideon Mac app?', 'Is there a Mac app for Gideon?', 'Does Gideon have a Mac app?',
  'Where do I download the Mac app for Gideon?', 'What macOS version does Gideon require?',
  'Will Gideon run on my MacBook?', 'Does Gideon work on Mac?', 'Does Gideon work on my MacBook?',
  'Can I use Gideon on my Mac?', 'Is Gideon available for Mac?', 'Can I get Gideon for my Mac?',
  'Does Gideon support macOS?', 'Is Gideon compatible with my iMac?'
]) {
  const hit = gideonAnswers.find(x => x.re.test(q));
  if (!hit?.macDownload || !hit.a.includes('macOS 14 or newer')) throw new Error('Missing Mac download or requirements for ' + q);
}
for (const q of ['How much does the Mac version of Gideon cost?', 'Can I download Gideon?', 'Can I get Gideon for Mac and iPhone?']) {
  if (!gideonAnswers.find(x => x.re.test(q))?.get) throw new Error('Expected general download for ' + q);
}
const bad = cases.filter(([q, want]) => !answer(q).startsWith(want));
for (const [q, want] of bad) console.error(`Wrong answer for "${q}": wanted "${want}…", got "${answer(q).slice(0, 40)}…"`);
if (bad.length) process.exit(1);
console.log(`OK: Speak to Gideon gives the right answer to all ${cases.length} checked questions.`);
