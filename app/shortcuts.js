// Each phrase maps to one action. Keep unrecognized clauses intact for the model.
const keys = {
  "new tab": "primary+t",
  "open a new tab": "primary+t",
  "open new tab": "primary+t",
  "next tab": "ctrl+tab",
  "previous tab": "ctrl+shift+tab",
  "last tab": "primary+9",
  "reopen closed tab": "primary+shift+t",
  "reopen the last tab": "primary+shift+t",
  "address bar": "primary+l",
  "select the address bar": "primary+l",
  "focus the address bar": "primary+l",
  "find on page": "primary+f",
  "find on this page": "primary+f",
  incognito: "primary+shift+n",
  "new incognito window": "primary+shift+n",
  "open incognito": "primary+shift+n",
  history: "primary+h",
  "open history": "primary+h",
  downloads: "primary+j",
  "open downloads": "primary+j",
  bookmarks: "primary+shift+o",
  "bookmark manager": "primary+shift+o",
  "bookmark this page": "primary+d",
  devtools: "primary+shift+i",
  "open devtools": "primary+shift+i",
  "tab search": "primary+shift+a",
  "search tabs": "primary+shift+a",
  "command palette": "primary+shift+p",
  "quick open": "primary+p",
  "global search": "primary+shift+f",
  "toggle sidebar": "primary+b",
  "open settings": "meta+i",
  "windows settings": "meta+i",
  "clipboard history": "meta+v",
  "snip screen": "meta+shift+s",
  "screenshot tool": "meta+shift+s",
  "quick menu": "meta+x",
  "task view": "meta+tab",
  "new virtual desktop": "ctrl+meta+d",
  "emoji picker": "meta+.",
  "task manager": "ctrl+shift+escape",
  "zoom in": "primary+=",
  "zoom out": "primary+-",
  "reset zoom": "primary+0",
  "actual size": "primary+0",
  "page down": "pagedown",
  "page up": "pageup",
  "select all": "primary+a",
  copy: "primary+c",
  "copy this": "primary+c",
  "copy karo": "primary+c",
  "copy selection": "primary+c",
  "copy the selection": "primary+c",
  "copy selected text": "primary+c",
  paste: "primary+v",
  "paste this": "primary+v",
  "paste karo": "primary+v",
  undo: "primary+z",
  "undo karo": "primary+z",
  redo: "primary+shift+z",
  save: "primary+s",
  "save this": "primary+s",
  "save file": "primary+s",
  "save karo": "primary+s",
  refresh: "primary+r",
  reload: "primary+r",
  "refresh page": "primary+r",
  "reload page": "primary+r",
  find: "primary+f",
  "search page": "primary+f",
  "press enter": "enter",
  "enter dabao": "enter",
  "hit enter": "enter",
  escape: "escape",
  "press escape": "escape",
  "bold the selection": "primary+b",
  "bold selected text": "primary+b",
  "italicize the selection": "primary+i",
  "italicize selected text": "primary+i",
  "underline the selection": "primary+u",
  "underline selected text": "primary+u",
};
const navigation = {
  "go back": ["primary+[", "alt+left"],
  "back jao": ["primary+[", "alt+left"],
  "go forward": ["primary+]", "alt+right"],
  "switch apps": ["primary+tab", "alt+tab"],
  "scroll to the top": ["primary+up", "ctrl+home"],
  "scroll to the bottom": ["primary+down", "ctrl+end"],
  "start of line": ["primary+left", "home"],
  "end of line": ["primary+right", "end"],
  "select to the start of the line": ["primary+shift+left", "shift+home"],
  "select to the end of the line": ["primary+shift+right", "shift+end"],
  "select previous word": ["alt+shift+left", "ctrl+shift+left"],
  "select next word": ["alt+shift+right", "ctrl+shift+right"],
};
const press = (text) => ({ action: "press", text });
function shortcut(text, platform) {
  if (Object.hasOwn(navigation, text))
    return press(navigation[text][platform === "darwin" ? 0 : 1]);
  if (Object.hasOwn(keys, text)) return press(keys[text]);
  const relative =
    /^(?:go|switch) to (?:the )?((?:next|previous|last) tab)$/.exec(text);
  if (relative) return press(keys[relative[1]]);
  const tab = /^(?:go to |switch to )?tab ([1-9])$/.exec(text);
  if (tab) return press("primary+" + tab[1]);
  const arrow = /^press (?:the )?(left|right|up|down) arrow(?: key)?$/.exec(
    text,
  );
  if (arrow) return press(arrow[1]);
  const scroll =
    /^scroll (up|down)(?: (a (?:little(?: bit)?|bit)(?: more)?|more|again|\d+))?$/.exec(
      text,
    );
  if (scroll) {
    const [, direction, amount] = scroll;
    const dy = amount?.startsWith("a ")
      ? 200
      : !amount || amount === "more" || amount === "again"
        ? 600
        : Number(amount);
    return { action: "scroll", dy: direction === "up" ? -dy : dy };
  }
  if (/^(?:right|double)[ -]click$/.test(text))
    return {
      action: text.startsWith("right") ? "right_click" : "double_click",
    };
  if (/^(?:take a |copy a )?screenshot$/.test(text))
    return { action: "copy_region", x: 0, y: 0, w: 1000, h: 1000 };
}
module.exports = { shortcut };
