import { Controller, Get } from "@nestjs/common";
import { ApiError } from "./client";
import { StudentsService } from "./students.service";
import { Datenbank } from "./datenbank";
import express from "express";
const app = express();
app.use(express.json());

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

@Controller("students")
export class StudentsController {
  @Get()
  getAllStudents() {
    return Datenbank.class.getAllStudents();
  }
}
