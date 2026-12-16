CREATE TABLE IF NOT EXISTS gameplay (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  mode TEXT NOT NULL,
  level INTEGER NOT NULL,
  reason TEXT NOT NULL,
  device TEXT NOT NULL,
  count INTEGER NOT NULL,
  value INTEGER NOT NULL,
  PRIMARY KEY(day,event,mode,level,reason,device)
);
