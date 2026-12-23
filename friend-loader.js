// Study Cards for friends. Paste this into a new script in the Scriptable app, name it "Study Cards" and run it once.
// It always runs the newest version from github.com/bryfarhamni/bari-study-day. Your progress stays on your own phone.
const fm = FileManager.local(), dir = fm.joinPath(fm.documentsDirectory(), "bari-study-cards"), path = fm.joinPath(dir, "app-main.js");
if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
try {
  const req = new Request("https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/app.js?t=" + Date.now());
  req.timeoutInterval = 12;
  const code = await req.loadString();
  if (code.includes("STUDY_APP") && code.includes("module.exports")) fm.writeString(path, code);
} catch (e) { } // offline: use the saved copy
if (fm.fileExists(path)) await importModule(path).run({ guest: true });
else {
  const a = new Alert();
  a.title = "Connect to the internet";
  a.message = "Study Cards needs internet the first time.";
  a.addCancelAction("OK");
  await a.presentAlert();
  Script.complete();
}
