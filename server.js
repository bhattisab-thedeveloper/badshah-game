// server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const PORT = 3000;
server.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);

let rooms = {}; // roomCode: { players, rounds, currentRound, rolesAssigned }

const ROLES = ["Badshah", "Wazir", "Chor", "Sipahi"];
const POINTS = { Badshah: 1000, Wazir: 800, Sipahi: 500, Chor: 0 };

io.on("connection", (socket) => {
  console.log("🟢 Player connected:", socket.id);

  socket.on("createRoom", () => {
    const roomCode = Math.random().toString(36).substring(2, 7).toUpperCase();
    rooms[roomCode] = {
      players: [],
      rolesAssigned: false,
      currentRound: 0,
      totalRounds: 0,
    };
    socket.join(roomCode);
    rooms[roomCode].players.push({
      id: socket.id,
      name: "Player 1",
      role: null,
      score: 0,
    });
    socket.emit("roomCreated", roomCode);
  });

  socket.on("joinRoom", ({ roomCode, name }) => {
    const room = rooms[roomCode];
    if (!room) return socket.emit("errorMsg", "Room not found!");
    if (room.players.length >= 4)
      return socket.emit("errorMsg", "Room is full!");
    socket.join(roomCode);
    room.players.push({ id: socket.id, name, role: null, score: 0 });
    io.to(roomCode).emit("playerList", room.players);
  });

  socket.on("setRounds", ({ roomCode, rounds }) => {
    const room = rooms[roomCode];
    if (!room) return;
    room.totalRounds = rounds;
    io.to(roomCode).emit("roundsSet", rounds);
  });

  socket.on("startGame", (roomCode) => {
    const room = rooms[roomCode];
    if (!room || room.players.length < 4)
      return socket.emit("errorMsg", "Need 4 players!");

    room.currentRound++;
    if (room.currentRound > room.totalRounds) {
      const winner = [...room.players].sort((a, b) => b.score - a.score);
      io.to(roomCode).emit("finalWinner", winner);
      return;
    }

    const shuffled = [...ROLES].sort(() => 0.5 - Math.random());
    room.players.forEach((p, i) => (p.role = shuffled[i]));
    room.rolesAssigned = true;

    const publicRoles = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      show: p.role === "Badshah" || p.role === "Wazir" ? p.role : "Unknown",
    }));

    io.to(roomCode).emit("rolesAssigned", {
      publicRoles,
      players: room.players,
      round: room.currentRound,
      totalRounds: room.totalRounds,
    });
  });

  socket.on("wazirGuess", ({ roomCode, guessedId }) => {
    const room = rooms[roomCode];
    if (!room) return;
    const wazir = room.players.find((p) => p.role === "Wazir");
    const chor = room.players.find((p) => p.role === "Chor");
    const badshah = room.players.find((p) => p.role === "Badshah");
    const sipahi = room.players.find((p) => p.role === "Sipahi");

    const correct = guessedId === chor.id;
    let resultMsg;

    if (correct) {
      wazir.score += 800;
      resultMsg = `✅ Wazir guessed correctly! Chor was ${chor.name}`;
    } else {
      chor.score += 800;
      resultMsg = `❌ Wazir guessed wrong! Chor was ${chor.name}`;
    }
    badshah.score += 1000;
    sipahi.score += 500;

    io.to(roomCode).emit("roundResult", {
      resultMsg,
      players: room.players,
      badshahId: badshah.id,
      round: room.currentRound,
      totalRounds: room.totalRounds,
    });
  });

  socket.on("disconnect", () => {
    console.log("🔴 Player disconnected:", socket.id);
    for (let [roomCode, room] of Object.entries(rooms)) {
      room.players = room.players.filter((p) => p.id !== socket.id);
      io.to(roomCode).emit("playerList", room.players);
    }
  });
});
