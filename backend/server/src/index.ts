import express from "express";
import { createServer } from "node:http";
import { Datenbank } from "../../API/datenbank";
import { API } from "../../API/client";
import { studentsRouter } from "../../API/classes";
import { classesRouter } from "../../API/classes";
import { teachersRouter } from "../../API/teachers";
import {cors} from "cors";
const app = express();

app.use(
  cors({
    origin: ["http://localhost:5173"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());
app.use(cors());

app.use("/api", studentsRouter);
app.use("/api", classesRouter);
app.use("/api", teachersRouter);

const httpServer = createServer(app);
const PORT = Number(process.env.PORT) || 3000;

httpServer.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Allowed methods: ["GET", "POST", "PUT", "DELETE"]`);
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({ error: "Interner Serverfehler" });
  },
);