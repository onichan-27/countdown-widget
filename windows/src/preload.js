const { contextBridge, ipcRenderer } = require('electron');
const on = (channel, cb) => ipcRenderer.on(channel, (_e, data) => cb(data));
contextBridge.exposeInMainWorld('api', {
  // widget
  onEvents: cb => { on('events', cb); ipcRenderer.send('widget-ready'); },
  onScale: cb => on('scale', cb),
  getScale: () => ipcRenderer.invoke('get-scale'),
  sendSize: (w, h) => ipcRenderer.send('size', w, h),
  dragStart: () => ipcRenderer.send('drag-start'),
  resizeStart: () => ipcRenderer.send('resize-start'),
  mouseUp: () => ipcRenderer.send('mouse-up'),
  menu: () => ipcRenderer.send('menu'),
  openEvents: () => ipcRenderer.send('open-events'),
  // Events window
  readEvents: () => ipcRenderer.invoke('read-events'),
  writeEvents: list => ipcRenderer.invoke('write-events', list),
  onFileChanged: cb => on('events', cb),
  openFile: () => ipcRenderer.send('open-file'),
});
