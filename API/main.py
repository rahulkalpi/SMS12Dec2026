from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import models
from database import engine
from routers import (
    admin_router,
    auth_router,
    common_router,
    student_router,
    teacher_router,
    users_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create any missing SMS* tables (like EnsureCreated in EF Core).
    # Runs in the server worker only, not in the auto-reload watcher process.
    models.Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="School Management System API", lifespan=lifespan)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",  # second dev server used for previews
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(users_router.router)
app.include_router(common_router.router)
app.include_router(admin_router.router)
app.include_router(teacher_router.router)
app.include_router(student_router.router)


@app.get("/")
def root():
    return {"status": "ok", "app": "School Management System API"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8001, reload=True)
