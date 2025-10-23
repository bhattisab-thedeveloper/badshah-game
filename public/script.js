const socket = io();
let roomCode = "";
let myId = null;
let myRole = null;
let currentBadshahId = null;

document.getElementById("createRoom").onclick = () => socket.emit("createRoom");

socket.on("roomCreated", (code) => {
  roomCode = code;
  document.getElementById("roomDisplay").innerText = code;
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("game").classList.remove("hidden");
});

document.getElementById("joinRoom").onclick = () => {
  const code = document.getElementById("roomCode").value.trim();
  const name = document.getElementById("playerName").value.trim();
  if (code && name) {
    roomCode = code;
    socket.emit("joinRoom", { roomCode: code, name });
    document.getElementById("menu").classList.add("hidden");
    document.getElementById("game").classList.remove("hidden");
    document.getElementById("roomDisplay").innerText = code;
  }
};

socket.on("playerList", (players) => {
  const list = document.getElementById("playerList");
  list.innerHTML = "";
  players.forEach((p) => {
    const li = document.createElement("li");
    li.innerText = `${p.name} - ${p.score} pts`;
    list.appendChild(li);
    if (p.id === socket.id) myId = p.id;
  });
});

document.getElementById("setRounds").onclick = () => {
  const rounds = parseInt(document.getElementById("roundCount").value);
  socket.emit("setRounds", { roomCode, rounds });
};

socket.on("roundsSet", (r) => {
  alert(`Rounds set to ${r}!`);
  document.getElementById("roundSelect").classList.add("hidden");
});

document.getElementById("startGame").onclick = () => {
  if (currentBadshahId && myId !== currentBadshahId) {
    alert("Only Badshah can start the next round!");
    return;
  }
  socket.emit("startGame", roomCode);
};

socket.on("rolesAssigned", ({ publicRoles, players, round, totalRounds }) => {
  const rolesDiv = document.getElementById("roles");
  rolesDiv.innerHTML = `<h3>Round ${round}/${totalRounds}</h3>`;
  publicRoles.forEach((r) => {
    const div = document.createElement("div");
    div.innerText = `${r.name}: ${r.show}`;
    rolesDiv.appendChild(div);
  });

  const me = players.find((p) => p.id === socket.id);
  myRole = me.role;
  alert(`Your role is: ${me.role}`);

  if (myRole === "Wazir") {
    const others = players.filter((p) => p.role !== "Wazir");
    const guessDiv = document.getElementById("guessSection");
    guessDiv.innerHTML = "<h3>Guess the Chor:</h3>";
    others.forEach((o) => {
      const btn = document.createElement("button");
      btn.innerText = o.name;
      btn.onclick = () => {
        socket.emit("wazirGuess", { roomCode, guessedId: o.id });
        guessDiv.innerHTML = "Waiting for results...";
      };
      guessDiv.appendChild(btn);
    });
  } else {
    document.getElementById("guessSection").innerHTML = "";
  }
});

socket.on(
  "roundResult",
  ({ resultMsg, players, badshahId, round, totalRounds }) => {
    currentBadshahId = badshahId;
    document.getElementById("result").innerText = resultMsg;

    const board = document.getElementById("scoreboard");
    board.innerHTML = "<h3>Scoreboard:</h3>";
    const ul = document.createElement("ul");
    players.forEach((p) => {
      const li = document.createElement("li");
      li.innerText = `${p.name}: ${p.score} pts`;
      ul.appendChild(li);
    });
    board.appendChild(ul);

    if (round < totalRounds) {
      if (myId === badshahId) {
        alert("You are the Badshah! Start next round.");
      } else {
        alert("Waiting for Badshah to start next round...");
      }
    }
  }
);

socket.on("finalWinner", (winner) => {
  const screen = document.getElementById("winnerScreen");
  screen.classList.remove("hidden");
  const list = document.getElementById("winnerList");
  list.innerHTML = "";
  winner.forEach((w, i) => {
    const li = document.createElement("li");
    li.innerText = `#${i + 1} ${w.name}: ${w.score} pts`;
    list.appendChild(li);
  });
});

socket.on("errorMsg", (msg) => alert(msg));
