const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const app = express();

// posgre接続
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

async function saveQuizToDB(difficulty, quiz) {
  await pool.query(
    `INSERT INTO questions
      (
        difficulty,
        question,
        answer,
        explanation,
        type,
        choices
      )
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      difficulty,
      quiz.question,
      quiz.answer,
      quiz.explanation || null,
      quiz.type,
      quiz.choices ? JSON.stringify(quiz.choices) : null
    ]
  );
}

// ログイン処理
app.post("/login", (req, res) => {
  const { password } = req.body;

  if (password === ADMIN_PASSWORD) {
    res.json({ ok: true });
  } else {
    res.json({ ok: false });
  }
});

// クイズを取得
app.get("/get-quiz", async (req, res) => {
  const difficulty = req.query.difficulty || "easy";
  const type = req.query.type;

  try {
    const quizzes = await loadQuizzesFromDB(difficulty, type);
    res.json(quizzes);
  } catch (e) {
    console.error(e);
    res.status(500).json([]);
  }
});

// クイズを保存
app.post("/save-quiz", async (req, res) => {
  console.log("===== /save-quiz =====");
  console.log(req.body);

  const { difficulty, quizData } = req.body;

  if (!difficulty || !quizData) {
    console.log("データ不足");
    return res.status(400).json({
      ok: false,
      message: "難易度と問題データが必要です"
    });
  }

  try {
    console.log("DBへ保存開始");
    await saveQuizToDB(difficulty, quizData);
    console.log("DBへ保存成功");

    res.json({
      ok: true,
      message: "問題を保存しました"
    });

  } 
 catch (e) {
  console.error("=== DB保存エラー ===");
  console.error(e);

  res.status(500).json({
    ok: false,
    message: e.message
  });
}
});

//クイズ読み込み
async function loadQuizzesFromDB(difficulty, type) {
  let sql = `
    SELECT *
    FROM questions
    WHERE difficulty = $1
  `;
  let params = [difficulty];

  if (type) {
    sql += ` AND type = $2`;
    params.push(type);
  }
  sql += ` ORDER BY id`;

  const result = await pool.query(sql, params);
  return result.rows;
}

//問題一覧API
app.get("/admin/questions", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM questions
      ORDER BY id DESC
    `);

    res.json(result.rows);

  } catch (e) {
    console.error(e);
    res.status(500).json([]);
  }
});

//削除API
app.delete("/admin/questions/:id", async (req, res) => {

  try {

    await pool.query(
      "DELETE FROM questions WHERE id=$1",
      [req.params.id]
    );

    res.json({ ok: true });

  } catch (e) {

    console.error(e);

    res.status(500).json({
      ok:false
    });

  }

});

//編集API
app.put("/admin/questions/:id", async (req, res) => {

  const q = req.body;

  try {

    await pool.query(
      `UPDATE questions
       SET question=$1,
           answer=$2,
           explanation=$3,
           type=$4,
           choices=$5
       WHERE id=$6`,
      [
        q.question,
        q.answer ?? null,
        q.explanation ?? null,
        q.type,
        q.choices ? JSON.stringify(q.choices) : null,
        req.params.id
      ]
    );

    res.json({ ok:true });

  } catch(e) {

    console.error(e);

    res.status(500).json({
      ok:false
    });

  }

});

app.listen(10000, async () => {
  console.log("Server running on port 10000");

  try {
    const result = await pool.query("SELECT NOW()");
    console.log("Supabase DB connection OK:", result.rows[0]);
  } catch (e) {
    console.error("Supabase DB connection FAILED:", e.message);
  }
});
