const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const db = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { 
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(express.json());
app.use(express.static('public'));

let sessions = {};

app.post('/session', (req, res) => {
  const nbQuestions = req.body.nbQuestions || 5;
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();

  db.all(`SELECT * FROM questions ORDER BY RANDOM() LIMIT ?`, [nbQuestions], (err, questions) => {
    if (err) return res.status(500).json({ error: err.message });
    
    sessions[code] = {
      code,
      questions,
      currentQuestionIndex: 0,
      players: {},
      currentAnswers: {},
      gameStarted: false,
      gameActive: false
    };
    console.log(`✅ ${code} (${questions.length}q)`);
    res.json({ code });
  });
});

app.post('/join', (req, res) => {
  const { code, pseudo } = req.body;
  const session = sessions[code];
  if (!session) return res.status(404).json({ error: "Session KO" });
  if (session.players[pseudo]) return res.status(409).json({ error: "Pseudo pris" });
  if (session.gameStarted) return res.status(403).json({ error: "Jeu lancé" });
  
  // CRÉÉ JOUER SI PAS EXISTANT
  session.players[pseudo] = { score: 0 };
  console.log(`👤 +${pseudo} → ${Object.keys(session.players).length}`);
  res.json({ players: Object.keys(session.players) });
});

app.get('/session/:code', (req, res) => {
  const session = sessions[req.params.code];
  if (!session) return res.status(404).json({ error: "KO" });
  const ranking = Object.entries(session.players || {}).sort((a,b)=>b[1].score-a[1].score);
  res.json({ 
    players: Object.keys(session.players || {}), 
    ranking, 
    gameStarted: session.gameStarted,
    qCurrent: session.currentQuestionIndex + 1,
    qTotal: session.questions?.length || 0 
  });
});

io.on('connection', (socket) => {
  console.log(`🔌 ${socket.id.slice(0,8)}`);

  socket.on('hostSession', (code) => socket.join(code));
  socket.on('joinRoom', ({code}) => socket.join(code));

  socket.on('startGame', (code) => {
    console.log(`🎮 START ${code}`);
    const session = sessions[code];
    if (!session) return;
    
    session.gameStarted = true;
    session.gameActive = true;
    session.currentQuestionIndex = 0;
    session.currentAnswers = {};
    
    io.to(code).emit('gameStarted');
    sendNextQuestion(session, code);
  });

  socket.on('submitAnswer', ({ code, pseudo, answerIndex, time }) => {
    const session = sessions[code];
    if (!session?.gameActive || session.currentAnswers[pseudo]) return;

    console.log(`💬 ${pseudo} → ${answerIndex}s${time}`);
    
    // FIX JOUEUR + INDEX
    if (!session.players[pseudo]) {
      console.log(`⚠️ Créé ${pseudo}`);
      session.players[pseudo] = { score: 0 };
    }
    
    const qIndex = session.currentQuestionIndex - 1;
    if (qIndex < 0 || !session.questions[qIndex]) return;
    
    const q = session.questions[qIndex];
    let score = 0;
    
    if (parseInt(answerIndex) === q.bonne_reponse) {
      score = time <= 5 ? 10 : time <= 10 ? 5 : 2;
      session.players[pseudo].score += score;
    }

    session.currentAnswers[pseudo] = true;
    console.log(`📊 ${pseudo}: ${session.players[pseudo].score}pts`);

    // CLASSMENT
    const ranking = Object.entries(session.players).sort((a,b)=>b[1].score-a[1].score);
    io.to(code).emit('updateRanking', ranking);

    // NEXT ?
    const answered = Object.keys(session.currentAnswers).length;
    const total = Object.keys(session.players).length;
    console.log(`📊 Rép: ${answered}/${total}`);
    
    if (answered >= total) {
      console.log(`🎉 Q SUIVANTE`);
      clearTimeout(session.questionTimeout);
      setTimeout(() => sendNextQuestion(session, code), 1500);
    }
  });
});

function sendNextQuestion(session, code) {
  const qIndex = session.currentQuestionIndex;
  if (qIndex >= session.questions.length) {
    console.log(`🏁 FIN ${code}`);
    const ranking = Object.entries(session.players).sort((a,b)=>b[1].score-a[1].score);
    io.to(code).emit('gameOver', ranking);
    return;
  }

  const q = session.questions[qIndex];
  session.currentAnswers = {};
  session.gameActive = true;
  
  console.log(`❓ Q${qIndex+1}/${session.questions.length}: ${q.question.slice(0,25)}`);
  
  io.to(code).emit('newQuestion', {
    question: q.question,
    options: [q.reponse1, q.reponse2, q.reponse3, q.reponse4],
    chrono: 10
  });

  session.currentQuestionIndex = qIndex + 1;
  
  session.questionTimeout = setTimeout(() => {
  console.log(`⏰ AUTO NEXT`);
  sendNextQuestion(session, code);
}, 15000); // 15 SECONDES



}

server.listen(3001, () => console.log('🚀 http://localhost:3001 - 21/20 READY'));
