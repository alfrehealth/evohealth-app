-- EvoHealth · esquema inicial

CREATE TABLE clientes (
  id           TEXT PRIMARY KEY,           -- va en el enlace: /p/<id>
  codigo_hash  TEXT NOT NULL,              -- SHA-256 del código de acceso (nunca el código en claro)
  nombre       TEXT NOT NULL,
  email        TEXT,
  sexo         TEXT NOT NULL CHECK (sexo IN ('hombre','mujer')),
  objetivo     TEXT NOT NULL,
  inicio       TEXT NOT NULL,              -- fecha ISO de inicio (marca las fases)
  fase         TEXT NOT NULL DEFAULT 'reset',
  banderas     TEXT NOT NULL DEFAULT '[]', -- JSON: situaciones de salud marcadas
  estado       TEXT NOT NULL DEFAULT 'activo',
  creado       TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE respuestas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id  TEXT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  version     INTEGER NOT NULL,
  datos       TEXT NOT NULL,               -- JSON de Respuestas
  creado      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (cliente_id, version)
);

CREATE TABLE planes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id      TEXT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  version         INTEGER NOT NULL,
  fase            TEXT NOT NULL,
  motivo          TEXT NOT NULL,           -- alta | cambio_respuestas | cambio_fase | coach
  datos           TEXT NOT NULL,           -- JSON de Plan
  revisado_coach  INTEGER NOT NULL DEFAULT 0,
  creado          TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (cliente_id, version)
);

-- Lo que apunta el cliente: check-ins, hábitos del día, series, peso.
CREATE TABLE registros (
  cliente_id  TEXT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  fecha       TEXT NOT NULL,               -- AAAA-MM-DD
  tipo        TEXT NOT NULL,               -- checkin | habitos | serie | comida
  clave       TEXT NOT NULL DEFAULT '',    -- p. ej. id del ejercicio
  datos       TEXT NOT NULL,
  actualizado TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (cliente_id, fecha, tipo, clave)
);

CREATE TABLE alertas (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id  TEXT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL,               -- seguridad | cambio_objetivo | sin_checkin
  detalle     TEXT NOT NULL,
  leida       INTEGER NOT NULL DEFAULT 0,
  creado      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_planes_cliente ON planes(cliente_id, version DESC);
CREATE INDEX idx_registros_cliente ON registros(cliente_id, fecha DESC);
CREATE INDEX idx_alertas_pendientes ON alertas(leida, creado DESC);
