const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./questions.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY,
    question TEXT,
    reponse1 TEXT,
    reponse2 TEXT,
    reponse3 TEXT,
    reponse4 TEXT,
    bonne_reponse INTEGER
  )`);

  db.get(`SELECT COUNT(*) as count FROM questions`, (err, row) => {
    if (row.count === 0) {
      const questions = [
        ['Quelle est la capitale de la France?', 'Paris', 'Lyon', 'Marseille', 'Toulouse', 1],
        ['2 + 2 = ?', '3', '4', '5', '6', 2],
        ['Plus grand océan ?', 'Atlantique', 'Pacifique', 'Indien', 'Arctique', 2],
        ['Planète la plus proche du Soleil ?', 'Vénus', 'Mercure', 'Terre', 'Mars', 2],
        ['Couleur cheval blanc Napoléon ?', 'Noir', 'Blanc', 'Gris', 'Marron', 2],
        ['Combien font 10 × 10 ?', '90', '100', '110', '120', 2],
        ['Capitale Italie ?', 'Venise', 'Rome', 'Milan', 'Naples', 2],
        ['Auteur Dom Juan ?', 'Hugo', 'Molière', 'Racine', 'Corneille', 2],
        ['Plus haute montagne ?', 'K2', 'Everest', 'Aconcagua', 'Denali', 2],
        ['π ≈ ?', '3.12', '3.14', '3.16', '3.18', 2]
      ];

      questions.forEach(q => {
        db.run(`INSERT INTO questions VALUES (NULL, ?, ?, ?, ?, ?)`, q);
      });
      console.log('✅ 10 questions ajoutées');
    }
  });
});

module.exports = db;
