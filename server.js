const express = require("express");
const session = require("express-session");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const db = new Database(path.join(__dirname,"data","cuidanino.db"));
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT UNIQUE NOT NULL,
 password TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'student',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS courses(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 modality TEXT NOT NULL,
 published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS modules(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 course_id INTEGER NOT NULL,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 content TEXT NOT NULL,
 position INTEGER NOT NULL,
 FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS enrollments(
 user_id INTEGER,
 course_id INTEGER,
 enrolled_at TEXT DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,course_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS progress(
 user_id INTEGER,
 module_id INTEGER,
 completed INTEGER DEFAULT 0,
 completed_at TEXT,
 PRIMARY KEY(user_id,module_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(module_id) REFERENCES modules(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS quiz_attempts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 score INTEGER NOT NULL,
 total INTEGER NOT NULL,
 answers TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS forum_posts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 body TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS piar_submissions(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 need TEXT NOT NULL,
 adjustment TEXT NOT NULL,
 strategy TEXT NOT NULL,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);

const count = db.prepare("SELECT COUNT(*) c FROM users").get().c;
if(!count){
  const hash = bcrypt.hashSync("Admin123!",10);
  const studentHash = bcrypt.hashSync("Docente123!",10);
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')").run("Administrador CuidaNiño","admin@cuidanino.local",hash);
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'student')").run("Docente Demo","docente@cuidanino.local",studentHash);
}
if(db.prepare("SELECT COUNT(*) c FROM courses").get().c===0){
 const course = db.prepare("INSERT INTO courses(title,description,modality) VALUES(?,?,?)").run(
  "Identificación temprana de señales de alarma del desarrollo en la primera infancia",
  "Ruta virtual para docentes de aula y de apoyo, centrada en observación, análisis de casos, aprendizaje autónomo y estrategias educativas.",
  "Virtual predominantemente asincrónica"
 );
 const cid=course.lastInsertRowid;
 const mods=[
 ["01 · Observación del desarrollo","Bases para observar situaciones del desarrollo y aprendizaje en contexto.","En la primera infancia, la observación pedagógica permite reconocer situaciones que requieren seguimiento. El docente registra evidencias del contexto, participación y aprendizaje, evitando conclusiones apresuradas y articulando los apoyos educativos disponibles.",1],
 ["02 · Análisis de casos reales","Aprender desde situaciones de aula y experiencias de la práctica docente.","Analiza situaciones reales y responde: ¿Qué habría hecho yo? El conocimiento se construye conectando experiencias previas con nuevas interpretaciones, desde un enfoque constructivista.",2],
 ["03 · Semáforo de señales de alarma","Clasificación pedagógica de situaciones para orientar el seguimiento.","Verde: observación y seguimiento cotidiano. Amarillo: situación que se repite y requiere registro, diálogo y seguimiento. Rojo: situación persistente que compromete significativamente la participación y requiere activar apoyos institucionales.",3],
 ["04 · Simulación de PIAR","Diseño de ajustes razonables para favorecer participación y aprendizaje.","A partir de un caso, formula una necesidad observada, un ajuste razonable y una estrategia de acompañamiento. El producto se entiende como simulación académica y debe articularse con los procedimientos institucionales.",4]
 ];
 const stmt=db.prepare("INSERT INTO modules(course_id,title,description,content,position) VALUES(?,?,?,?,?)");
 mods.forEach(m=>stmt.run(cid,...m));
}
const courseId=db.prepare("SELECT id FROM courses LIMIT 1").get().id;

app.use(express.json({limit:"1mb"}));
app.use(express.urlencoded({extended:true}));
app.use(session({
 secret:process.env.SESSION_SECRET||"cuidanino-demo-secret-change-me",
 resave:false, saveUninitialized:false,
 cookie:{httpOnly:true,sameSite:"lax",maxAge:1000*60*60*8}
}));
app.use(express.static(path.join(__dirname,"public")));

function user(req){return req.session.user||null}
function auth(req,res,next){if(!user(req))return res.status(401).json({error:"Debes iniciar sesión."});next()}
function admin(req,res,next){if(!user(req)||user(req).role!=="admin")return res.status(403).json({error:"Acceso restringido."});next()}

app.post("/api/register",(req,res)=>{
 const {name,email,password}=req.body;
 if(!name||!email||!password||password.length<6)return res.status(400).json({error:"Completa los datos. La contraseña debe tener mínimo 6 caracteres."});
 try{
  const hash=bcrypt.hashSync(password,10);
  const info=db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'student')").run(name.trim(),email.trim().toLowerCase(),hash);
  db.prepare("INSERT OR IGNORE INTO enrollments(user_id,course_id) VALUES(?,?)").run(info.lastInsertRowid,courseId);
  req.session.user={id:info.lastInsertRowid,name:name.trim(),email:email.trim().toLowerCase(),role:"student"};
  res.json({user:req.session.user});
 }catch(e){res.status(409).json({error:"Ese correo ya está registrado."})}
});
app.post("/api/login",(req,res)=>{
 const {email,password}=req.body;
 const u=db.prepare("SELECT * FROM users WHERE email=?").get((email||"").trim().toLowerCase());
 if(!u||!bcrypt.compareSync(password||"",u.password))return res.status(401).json({error:"Correo o contraseña incorrectos."});
 req.session.user={id:u.id,name:u.name,email:u.email,role:u.role};
 db.prepare("INSERT OR IGNORE INTO enrollments(user_id,course_id) VALUES(?,?)").run(u.id,courseId);
 res.json({user:req.session.user});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me",(req,res)=>res.json({user:user(req)}));

app.get("/api/course",auth,(req,res)=>{
 const c=db.prepare("SELECT * FROM courses WHERE id=?").get(courseId);
 const mods=db.prepare(`
 SELECT m.*,COALESCE(p.completed,0) completed
 FROM modules m LEFT JOIN progress p ON p.module_id=m.id AND p.user_id=?
 WHERE m.course_id=? ORDER BY m.position`).all(req.session.user.id,courseId);
 const completed=mods.filter(x=>x.completed).length;
 res.json({course:c,modules:mods,completed,percent:Math.round(completed/mods.length*100)});
});
app.get("/api/module/:id",auth,(req,res)=>{
 const m=db.prepare("SELECT * FROM modules WHERE id=? AND course_id=?").get(req.params.id,courseId);
 if(!m)return res.status(404).json({error:"Módulo no encontrado"});
 res.json(m);
});
app.post("/api/module/:id/complete",auth,(req,res)=>{
 const m=db.prepare("SELECT id FROM modules WHERE id=? AND course_id=?").get(req.params.id,courseId);
 if(!m)return res.status(404).json({error:"Módulo no encontrado"});
 db.prepare(`INSERT INTO progress(user_id,module_id,completed,completed_at) VALUES(?,?,1,CURRENT_TIMESTAMP)
 ON CONFLICT(user_id,module_id) DO UPDATE SET completed=1,completed_at=CURRENT_TIMESTAMP`).run(req.session.user.id,m.id);
 res.json({ok:true});
});

const quiz=[
 {id:1,q:"¿Qué acción es más coherente con una observación pedagógica responsable?",opts:["Emitir un diagnóstico inmediato","Registrar evidencias del contexto y hacer seguimiento","Ignorar la situación","Comparar al niño con otro"],a:1},
 {id:2,q:"En la ruta del semáforo, una situación repetida que requiere seguimiento corresponde a:",opts:["Verde","Amarillo","Rojo","Ninguna"],a:1},
 {id:3,q:"¿Cuál es el enfoque principal planteado para el EVA?",opts:["Memorización","Aprendizaje autónomo/autorregulado","Clase magistral presencial","Entrenamiento clínico"],a:1},
 {id:4,q:"¿Qué caracteriza la simulación PIAR del EVA?",opts:["Una evaluación médica","Un ajuste razonable para favorecer participación y aprendizaje","Una sanción disciplinaria","Un examen final"],a:1}
];
app.get("/api/quiz",auth,(req,res)=>res.json(quiz.map(({a,...x})=>x)));
app.post("/api/quiz",auth,(req,res)=>{
 const answers=req.body.answers||[];
 const score=quiz.reduce((s,q,i)=>s+(Number(answers[i])===q.a?1:0),0);
 db.prepare("INSERT INTO quiz_attempts(user_id,score,total,answers) VALUES(?,?,?,?)").run(req.session.user.id,score,quiz.length,JSON.stringify(answers));
 res.json({score,total:quiz.length,percent:Math.round(score/quiz.length*100)});
});

app.get("/api/forum",auth,(req,res)=>{
 const posts=db.prepare(`SELECT f.id,f.body,f.created_at,u.name FROM forum_posts f JOIN users u ON u.id=f.user_id ORDER BY f.id DESC`).all();
 res.json(posts);
});
app.post("/api/forum",auth,(req,res)=>{
 if(!req.body.body?.trim())return res.status(400).json({error:"Escribe una reflexión."});
 db.prepare("INSERT INTO forum_posts(user_id,body) VALUES(?,?)").run(req.session.user.id,req.body.body.trim());
 res.json({ok:true});
});

app.post("/api/piar",auth,(req,res)=>{
 const {need,adjustment,strategy}=req.body;
 if(!need||!adjustment||!strategy)return res.status(400).json({error:"Completa todos los campos."});
 db.prepare("INSERT INTO piar_submissions(user_id,need,adjustment,strategy) VALUES(?,?,?,?)").run(req.session.user.id,need,adjustment,strategy);
 res.json({ok:true});
});
app.get("/api/dashboard",auth,(req,res)=>{
 const uid=req.session.user.id;
 const total=db.prepare("SELECT COUNT(*) c FROM modules WHERE course_id=?").get(courseId).c;
 const done=db.prepare("SELECT COUNT(*) c FROM progress p JOIN modules m ON m.id=p.module_id WHERE p.user_id=? AND p.completed=1 AND m.course_id=?").get(uid,courseId).c;
 const attempts=db.prepare("SELECT score,total,created_at FROM quiz_attempts WHERE user_id=? ORDER BY id DESC LIMIT 5").all(uid);
 const posts=db.prepare("SELECT COUNT(*) c FROM forum_posts WHERE user_id=?").get(uid).c;
 const piar=db.prepare("SELECT COUNT(*) c FROM piar_submissions WHERE user_id=?").get(uid).c;
 res.json({percent:Math.round(done/total*100),done,total,attempts,posts,piar});
});

app.get("/api/admin/overview",admin,(req,res)=>{
 const users=db.prepare("SELECT id,name,email,role,created_at FROM users ORDER BY id DESC").all();
 const posts=db.prepare(`SELECT f.*,u.name FROM forum_posts f JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 20`).all();
 const piar=db.prepare(`SELECT p.*,u.name FROM piar_submissions p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC LIMIT 20`).all();
 res.json({users,posts,piar});
});

app.use((req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`CuidaNiño Virtual disponible en http://localhost:${PORT}`));
