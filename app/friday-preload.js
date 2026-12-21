const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pilot", {
  transcript: (fn) => ipcRenderer.on("friday:transcript", (_, text) => fn(text)),
  send: (op, data) => ipcRenderer.invoke("friday:action", op, data),
  watch: (fn) => ipcRenderer.on("friday:event", (_, data) => fn(data)),
});
