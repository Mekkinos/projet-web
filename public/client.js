const socket = io();
let chronoInterval, currentCode, currentPseudo, isHost = false;

// RENDRE FONCTIONS GLOBALES POUR onclick HTML
window.createSession = function() {
  const nbQuestions = parseInt(document.getElementById('nbQuestions').value) || 10;
  const pseudo = document.getElementById('hostPseudo').value.trim() || 'Hôte';

  fetch('/session', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({nbQuestions})
  })
  .then(r => r.json())
  .then(data => {
    currentCode = data.code;
    currentPseudo = pseudo;
    isHost = true;
    showMessage('createCode', `✅ CODE: ${data.code}`);
    socket.emit('hostSession', currentCode);
    setTimeout(() => {
      location.href = `lobby.html?code=${currentCode}&pseudo=${pseudo}&host=true`;
    }, 1500);
  })
  .catch(err => {
    console.error(err);
    showMessage('createCode', '❌ Erreur serveur', true);
  });
};

window.joinSession = function() {
  const pseudo = document.getElementById('pseudo').value.trim();
  const code = document.getElementById('code').value.trim().toUpperCase();
  
  if (!pseudo || !code) {
    return showMessage('joinMessage', '❌ Pseudo + Code requis', true);
  }

  fetch('/join', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({code, pseudo})
  })
  .then(r => r.json())
  .then(data => {
    currentCode = code;
    currentPseudo = pseudo;
    showMessage('joinMessage', '✅ Rejoint !');
    socket.emit('joinRoom', {code, pseudo});
    setTimeout(() => {
      location.href = `lobby.html?code=${code}&pseudo=${pseudo}`;
    }, 1000);
  })
  .catch(err => {
    console.error(err);
    showMessage('joinMessage', '❌ Code invalide/pseudo pris', true);
  });
};

function showMessage(id, text, error = false) {
  const el = document.getElementById(id);
  if (el) {
    el.textContent = text;
    el.style.color = error ? '#ef4444' : '#10b981';
    setTimeout(() => el.textContent = '', 5000);
  }
}

// LOBBY
if (location.pathname.includes('lobby.html')) {
  const params = new URLSearchParams(location.search);
  currentCode = params.get('code')?.toUpperCase();
  currentPseudo = params.get('pseudo');
  isHost = params.get('host') === 'true';

  const codeEl = document.getElementById('sessionCode');
  const hostControls = document.getElementById('hostControls');
  if (codeEl) codeEl.textContent = currentCode || '----';
  
  socket.emit('joinRoom', {code: currentCode, pseudo: currentPseudo});

  if (isHost && hostControls) {
    hostControls.style.display = 'block';
  }

  const updateLobby = () => {
    if (!currentCode) return;
    
    fetch(`/session/${currentCode}`)
      .then(r => r.json())
      .then(data => {
        const playersList = document.getElementById('playersList');
        if (playersList) {
          playersList.innerHTML = data.players?.map(p => `<p>• ${p}</p>`).join('') || '<p>🕒 Premier joueur ?</p>';
        }
        
        const countEl = document.getElementById('playerCount');
        if (countEl) countEl.textContent = `(${data.players?.length || 0})`;
        
        if (data.gameStarted) {
          document.getElementById('status').textContent = '🎮 Redirection jeu...';
          setTimeout(() => {
            location.href = `game.html?code=${currentCode}&pseudo=${currentPseudo}`;
          }, 800);
        }
      })
      .catch(err => {
        console.error(err);
        document.getElementById('status').textContent = '❌ Session terminée';
      });
  };

  updateLobby();
  setInterval(updateLobby, 1500);

  // BOUTON START CORRIGÉ
  const startBtn = document.getElementById('startBtn');
  if (startBtn) {
    startBtn.onclick = (e) => {
      e.preventDefault();
      console.log('🚀 START EMIT', currentCode); // DEBUG
      socket.emit('startGame', currentCode);
      document.getElementById('status').textContent = '⏳ Démarrage en cours...';
      startBtn.disabled = true;
      startBtn.textContent = 'Lancement...';
    };
  }

  // ÉCOUTE HOST CONNECTED
  socket.on('hostConnected', () => {
    if (isHost) document.getElementById('status').textContent = '✅ Vous êtes l\'hôte';
  });
}


// GAME
if (location.pathname.includes('game.html')) {
  const params = new URLSearchParams(location.search);
  currentCode = params.get('code')?.toUpperCase();
  currentPseudo = params.get('pseudo');
  
  document.getElementById('playerName').textContent = currentPseudo;
  document.getElementById('sessionCode').textContent = currentCode;
  
  socket.emit('joinRoom', {code: currentCode, pseudo: currentPseudo});

  socket.on('newQuestion', ({question, options, chrono}) => {
    document.getElementById('question').textContent = question;
    const container = document.getElementById('options');
    container.innerHTML = options.map((opt, i) => 
      `<button class="answer-btn" onclick="window.submitAnswer(${i+1})">${opt}</button>`
    ).join('');
    startChrono(chrono);
    document.getElementById('ranking').classList.add('hidden');
  });

  socket.on('updateRanking', ranking => {
    const list = document.getElementById('rankingList');
    if (list) {
      list.innerHTML = ranking.map(([name, data], i) => 
        `<p>${i+1}️⃣ <strong>${name}</strong>: ${data.score}pts</p>`
      ).join('');
      document.getElementById('ranking').classList.remove('hidden');
    }
  });

  socket.on('gameOver', ranking => {
    const query = encodeURIComponent(JSON.stringify(ranking));
    location.href = `end.html?ranking=${query}`;
  });

  window.submitAnswer = function(answerIndex) {
    clearInterval(chronoInterval);
    const time = parseInt(document.getElementById('chrono').textContent) || 10;
    socket.emit('submitAnswer', {
      code: currentCode, 
      pseudo: currentPseudo, 
      answerIndex, 
      time
    });
    document.getElementById('options').innerHTML = '<p class="answered">✅ Réponse envoyée !</p>';
  };

  function startChrono(seconds) {
    clearInterval(chronoInterval);
    const chronoEl = document.getElementById('chrono');
    chronoEl.textContent = seconds;
    chronoInterval = setInterval(() => {
      seconds--;
      chronoEl.textContent = seconds;
      if (seconds <= 0) {
        clearInterval(chronoInterval);
        document.getElementById('options').innerHTML = '<p class="timeup">⏰ Temps écoulé !</p>';
      }
    }, 1000);
  }
}
