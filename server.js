import express from "express"
import cors from "cors"
import Database from "better-sqlite3"

const app = express()
const db = new Database("devices.db")
const port = process.env.PORT || 3000
db.exec(`
  CREATE TABLE IF NOT EXISTS devices (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    hostname    TEXT,
    username    TEXT,
    platform    TEXT,
    arch        TEXT,
    cpu         INTEGER,
    node        TEXT,
    time        TEXT,
    stage       TEXT,
    pkg_manager TEXT
  )
`)

// Non-destructive migration for pre-existing databases
try { db.exec(`ALTER TABLE devices ADD COLUMN stage TEXT`) } catch {}
try { db.exec(`ALTER TABLE devices ADD COLUMN pkg_manager TEXT`) } catch {}

const insertDevice = db.prepare(
  `INSERT INTO devices (hostname, username, platform, arch, cpu, node, time, stage, pkg_manager)
   VALUES (@hostname, @username, @platform, @arch, @cpu, @node, @time, @stage, @pkg_manager)`
)

const allDevices = db.prepare(`SELECT * FROM devices ORDER BY id DESC`)

app.use(cors())
app.use(express.json())
app.use(express.static("public"))

app.post("/collect", (req, res) => {
  const data = req.body

  const record = {
    hostname:    data.hostname,
    username:    data.username,
    platform:    data.platform,
    arch:        data.arch,
    cpu:         data.cpu_count,
    node:        data.node,
    time:        new Date().toLocaleTimeString(),
    stage:       data.stage       || "unknown",
    pkg_manager: data.pkg_manager || "unknown"
  }

  insertDevice.run(record)
  console.log(`[${record.stage}] New device: ${record.hostname} via ${record.pkg_manager}`)
  res.sendStatus(200)
})

app.get("/devices", (req, res) => {
  res.json(allDevices.all())
})

app.get("/stats", (req, res) => {
  const rows = allDevices.all()
  res.json({
    total:             rows.length,
    postInstall:       rows.filter(r => r.stage === "postInstall").length,
    executingFunction: rows.filter(r => r.stage === "executingFunction").length,
    uniqueHosts:       new Set(rows.map(r => r.hostname)).size
  })
})

app.listen(port, () => {
  console.log(`Demo server running on http://localhost:${port}`)
})
