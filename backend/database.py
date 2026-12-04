"""Keep the existing string-based API while storing real Postgres timestamps."""
from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.types import TypeDecorator


class ISODateTime(TypeDecorator):
    impl = String(40)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        return dialect.type_descriptor(DateTime(timezone=True) if dialect.name == 'postgresql' else String(40))

    def process_bind_param(self, value, dialect):
        if value is not None and dialect.name == 'postgresql' and isinstance(value, str):
            return datetime.fromisoformat(value)
        return value

    def process_result_value(self, value, dialect):
        return value.isoformat() if isinstance(value, datetime) else value
