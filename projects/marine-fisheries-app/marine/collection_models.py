"""Shared request constraints for collection orders and their independent review."""

from pydantic import BaseModel, ConfigDict, Field

MAX_SOURCES = 100
MAX_RECORDS = 128


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class NewOrder(Strict):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{8,128}$")
    siteId: str = Field(min_length=1, max_length=128)
    deviceId: str = Field(min_length=1, max_length=128)
    startAt: float
    endAt: float


class Change(Strict):
    requestId: str = Field(pattern=r"^[A-Za-z0-9_-]{8,128}$")
    expectedRevision: int = Field(ge=1)


class SourceRef(Strict):
    eventId: str = Field(min_length=1, max_length=128)
    revision: str = Field(pattern=r"^[a-f0-9]{64}$")


class Sources(Change):
    sources: list[SourceRef] = Field(min_length=1, max_length=MAX_SOURCES)


class Record(Change):
    path: str = Field(min_length=1, max_length=512)
    recordId: str = Field(min_length=1, max_length=128)
