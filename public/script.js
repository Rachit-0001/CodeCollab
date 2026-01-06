const socket = io();

/* =======================
   ROOM LOGIC
======================= */
const params = new URLSearchParams(window.location.search);
let roomId = params.get("room");

if (!roomId) {
  roomId = Math.random().toString(36).substring(2, 8);
  history.replaceState({}, "", `?room=${roomId}`);
}

/* =======================
   USER
======================= */
const username = prompt("Enter your name:");
socket.emit("join-room", { roomId, username });

/* =======================
   STATUS + COPY LINK
======================= */
document.getElementById("roomInfo").innerHTML =
  `Room ID: <b>${roomId}</b>`;

document.getElementById("copyLink").onclick = () => {
  navigator.clipboard.writeText(window.location.href);
  alert("Invite link copied!");
};

/* =======================
   MONACO SETUP
======================= */
require.config({
  paths: { vs: "https://unpkg.com/monaco-editor@0.45.0/min/vs" }
});

let editor;
let currentFile = "";
let isRemoteChange = false;

require(["vs/editor/editor.main"], function () {

  editor = monaco.editor.create(
    document.getElementById("editor"),
    {
      value: "",
      language: "javascript",
      theme: "vs-dark",
      automaticLayout: true
    }
  );

  /* 🔥 LOCAL EDIT → SEND TO SERVER */
  editor.onDidChangeModelContent(() => {
    if (isRemoteChange || !currentFile) return;

    socket.emit("code-change", {
      roomId,
      filename: currentFile,
      content: editor.getValue()
    });
  });
});

/* =======================
   LOAD ROOM FILES
======================= */
socket.on("load-room", (room) => {
  const list = document.getElementById("fileList");
  list.innerHTML = "";

  Object.keys(room.files).forEach((file) => {
    const li = document.createElement("li");
    li.innerText = file;
    li.onclick = () => openFile(file);
    list.appendChild(li);
  });

  openFile(room.activeFile);
});

/* =======================
   OPEN FILE
======================= */
function openFile(filename) {
  currentFile = filename;
  socket.emit("open-file", { roomId, filename });
}

socket.on("open-file-content", ({ filename, content }) => {
  currentFile = filename;
  isRemoteChange = true;
  editor.setValue(content);
  isRemoteChange = false;
});

/* =======================
   REMOTE CODE UPDATE
======================= */
socket.on("code-update", ({ filename, content }) => {
  if (filename === currentFile) {
    isRemoteChange = true;
    editor.setValue(content);
    isRemoteChange = false;
  }
});

/* =======================
   CREATE NEW FILE
======================= */
document.getElementById("newFileBtn").onclick = () => {
  const name = prompt("Enter file name:");
  if (name) {
    socket.emit("create-file", { roomId, filename: name });
  }
};

/* =======================
   CHAT
======================= */
const chatInput = document.getElementById("chatInput");
const messages = document.getElementById("messages");

chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && chatInput.value.trim()) {
    socket.emit("chat-message", {
      roomId,
      message: chatInput.value
    });

    messages.innerHTML += `<div><b>You:</b> ${chatInput.value}</div>`;
    chatInput.value = "";
  }
});

socket.on("chat-message", ({ username, message }) => {
  messages.innerHTML += `<div><b>${username}:</b> ${message}</div>`;
});

/* =======================
   RUN JAVASCRIPT
======================= */
document.getElementById("runBtn").onclick = () => {
  const output = document.getElementById("outputArea");
  output.textContent = "";

  if (!editor) {
    output.textContent = "Editor not ready";
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.appendChild(iframe);

  // Capture console.log
  iframe.contentWindow.console.log = (...args) => {
    output.textContent += args.join(" ") + "\n";
  };

  try {
    iframe.contentWindow.eval(editor.getValue());
  } catch (e) {
    output.textContent += "❌ Error: " + e.message;
  }

  document.body.removeChild(iframe);
};
