const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {};

io.on("connection", (socket) => {

  socket.on("join-room", ({ roomId, username }) => {
    socket.join(roomId);
    socket.username = username;

    if (!rooms[roomId]) {
      rooms[roomId] = {
        files: { "main.js": "// Start coding 🚀\n" },
        activeFile: "main.js"
      };
    }

    socket.emit("load-room", rooms[roomId]);
  });

  socket.on("code-change", ({ roomId, filename, content }) => {
    if (!rooms[roomId]) return;
    rooms[roomId].files[filename] = content;
    socket.to(roomId).emit("code-update", { filename, content });
  });

  socket.on("create-file", ({ roomId, filename }) => {
    if (!rooms[roomId]) return;
    rooms[roomId].files[filename] = "";
    rooms[roomId].activeFile = filename;
    io.to(roomId).emit("load-room", rooms[roomId]);
  });

  socket.on("open-file", ({ roomId, filename }) => {
    if (!rooms[roomId]) return;
    rooms[roomId].activeFile = filename;
    socket.emit("open-file-content", {
      filename,
      content: rooms[roomId].files[filename]
    });
  });

  socket.on("chat-message", ({ roomId, message }) => {
    socket.to(roomId).emit("chat-message", {
      username: socket.username,
      message
    });
  });
});

server.listen(3000, () =>
  console.log("Server running at http://localhost:3000")
);
