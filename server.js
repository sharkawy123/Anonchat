// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let waitingSocketId = null;

io.on('connection', (socket) => {
  socket.on('join_queue', () => {
    if (waitingSocketId && waitingSocketId !== socket.id) {
      const partner = io.sockets.sockets.get(waitingSocketId);
      if (!partner) {
        waitingSocketId = socket.id;
        socket.emit('waiting');
        return;
      }
      const roomId = `room_${waitingSocketId}_${socket.id}`;
      waitingSocketId = null;
      partner.join(roomId);
      socket.join(roomId);
      partner.data.roomId = roomId;
      socket.data.roomId = roomId;
      partner.emit('matched', { roomId });
      socket.emit('matched', { roomId });
    } else {
      waitingSocketId = socket.id;
      socket.emit('waiting');
    }
  });

  socket.on('chat_message', ({ roomId, message }) => {
    if (!roomId || !message) return;
    socket.to(roomId).emit('chat_message', { message });
  });

  socket.on('leave', () => {
    const roomId = socket.data.roomId;
    if (roomId) socket.to(roomId).emit('partner_left');
    if (waitingSocketId === socket.id) waitingSocketId = null;
  });

  socket.on('disconnect', () => {
    const roomId = socket.data?.roomId;
    if (roomId) socket.to(roomId).emit('partner_left');
    if (waitingSocketId === socket.id) waitingSocketId = null;
  });
});

server.listen(3000, () => console.log("running"));