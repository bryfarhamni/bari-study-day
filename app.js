// STUDY_APP forwarder: the phone's loader reads this file from the gist.
// It runs the newest app.js from github.com/bryfarhamni/bari-study-day, so edits there reach the phone.
module.exports.run = async () => {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.documentsDirectory(), "bari-study-cards");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const path = fm.joinPath(dir, "app-main.js");
  try {
    const req = new Request("https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/app.js?t=" + Date.now());
    req.timeoutInterval = 12;
    const code = await req.loadString();
    if (code.includes("STUDY_APP") && code.includes("module.exports")) fm.writeString(path, code);
  } catch (e) { } // offline: use the saved copy
  if (fm.fileExists(path)) return importModule(path).run();
  const a = new Alert();
  a.title = "Connect to the internet";
  a.message = "Study Cards needs internet the first time.";
  a.addCancelAction("OK");
  await a.presentAlert();
  Script.complete();
};
