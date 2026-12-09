"""Pydantic request and response schemas for I.N.D.U.S RISE API."""

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

ApplicationStatus = Literal["Pending", "Approved", "Rejected"]


def _strip_optional(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def _strip_required(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Field cannot be empty or whitespace only.")
    return cleaned


class HealthResponse(BaseModel):
    status: str
    database: str
    timestamp: datetime


class AdminLoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=1, max_length=256)

    @field_validator("username")
    @classmethod
    def clean_username(cls, value: str) -> str:
        return _strip_required(value)


class AdminUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    full_name: str
    is_active: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    admin: AdminUserResponse


class MembershipCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    branch_year: Optional[str] = Field(default=None, max_length=100)
    interest_area: Optional[str] = Field(default=None, max_length=120)
    message: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        cleaned = _strip_required(value)
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("branch_year", "interest_area", "message", mode="before")
    @classmethod
    def normalize_optionals(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class MembershipPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    status: str
    created_at: datetime


class MembershipStatusUpdate(BaseModel):
    status: ApplicationStatus
    note: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("note", mode="before")
    @classmethod
    def normalize_note(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class StatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    previous_status: Optional[str] = None
    new_status: str
    note: Optional[str] = None
    changed_by_id: Optional[int] = None
    changed_by_username: Optional[str] = None
    changed_at: datetime


class MembershipAdminResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    branch_year: Optional[str] = None
    interest_area: Optional[str] = None
    message: Optional[str] = None
    status: str
    reviewer_note: Optional[str] = None
    reviewed_by_id: Optional[int] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class MembershipDetailResponse(MembershipAdminResponse):
    status_history: List[StatusHistoryResponse] = Field(default_factory=list)


class MembershipListResponse(BaseModel):
    items: List[MembershipAdminResponse]
    total: int
    skip: int
    limit: int


class EventBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    slug: Optional[str] = Field(default=None, max_length=220)
    description: Optional[str] = Field(default=None, max_length=5000)
    event_date_text: Optional[str] = Field(default=None, max_length=120)
    event_date: Optional[datetime] = None
    location: Optional[str] = Field(default=None, max_length=200)
    category: Optional[str] = Field(default=None, max_length=100)
    image_url: Optional[str] = Field(default=None, max_length=500)
    registration_url: Optional[str] = Field(default=None, max_length=500)
    is_published: bool = False
    display_order: int = 0

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = _strip_required(value)
        if len(cleaned) < 2:
            raise ValueError("Title must be at least 2 characters.")
        return cleaned

    @field_validator(
        "slug",
        "description",
        "event_date_text",
        "location",
        "category",
        "image_url",
        "registration_url",
        mode="before",
    )
    @classmethod
    def clean_optional_fields(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class EventCreateRequest(EventBase):
    pass


class EventUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    slug: Optional[str] = Field(default=None, max_length=220)
    description: Optional[str] = Field(default=None, max_length=5000)
    event_date_text: Optional[str] = Field(default=None, max_length=120)
    event_date: Optional[datetime] = None
    location: Optional[str] = Field(default=None, max_length=200)
    category: Optional[str] = Field(default=None, max_length=100)
    image_url: Optional[str] = Field(default=None, max_length=500)
    registration_url: Optional[str] = Field(default=None, max_length=500)
    is_published: Optional[bool] = None
    display_order: Optional[int] = None

    @field_validator("title")
    @classmethod
    def validate_optional_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = _strip_required(value)
        if len(cleaned) < 2:
            raise ValueError("Title must be at least 2 characters.")
        return cleaned

    @field_validator(
        "slug",
        "description",
        "event_date_text",
        "location",
        "category",
        "image_url",
        "registration_url",
        mode="before",
    )
    @classmethod
    def clean_optional_fields(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    slug: Optional[str] = None
    description: Optional[str] = None
    event_date_text: Optional[str] = None
    event_date: Optional[datetime] = None
    location: Optional[str] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    registration_url: Optional[str] = None
    is_published: bool
    display_order: int
    created_at: datetime
    updated_at: datetime


class EventListResponse(BaseModel):
    items: List[EventResponse]
    total: int
    skip: int
    limit: int


class TeamMemberBase(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    role: str = Field(..., min_length=2, max_length=120)
    team_year: int = Field(..., ge=2000, le=2100)
    department: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)
    bio: Optional[str] = Field(default=None, max_length=2000)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    linkedin_url: Optional[str] = Field(default=None, max_length=500)
    github_url: Optional[str] = Field(default=None, max_length=500)
    is_active: bool = True
    display_order: int = 0

    @field_validator("full_name", "role")
    @classmethod
    def validate_required_strings(cls, value: str) -> str:
        cleaned = _strip_required(value)
        if len(cleaned) < 2:
            raise ValueError("Value must be at least 2 characters.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, value: Optional[str]) -> Optional[str]:
        cleaned = _strip_optional(value)
        return cleaned.lower() if cleaned else None

    @field_validator(
        "department",
        "phone",
        "bio",
        "avatar_url",
        "linkedin_url",
        "github_url",
        mode="before",
    )
    @classmethod
    def clean_optionals(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class TeamMemberCreateRequest(TeamMemberBase):
    pass


class TeamMemberUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[str] = Field(default=None, min_length=2, max_length=120)
    team_year: Optional[int] = Field(default=None, ge=2000, le=2100)
    department: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=40)
    bio: Optional[str] = Field(default=None, max_length=2000)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    linkedin_url: Optional[str] = Field(default=None, max_length=500)
    github_url: Optional[str] = Field(default=None, max_length=500)
    is_active: Optional[bool] = None
    display_order: Optional[int] = None

    @field_validator("full_name", "role")
    @classmethod
    def validate_optional_required(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = _strip_required(value)
        if len(cleaned) < 2:
            raise ValueError("Value must be at least 2 characters.")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, value: Optional[str]) -> Optional[str]:
        cleaned = _strip_optional(value)
        return cleaned.lower() if cleaned else None

    @field_validator(
        "department",
        "phone",
        "bio",
        "avatar_url",
        "linkedin_url",
        "github_url",
        mode="before",
    )
    @classmethod
    def clean_optionals(cls, value: Optional[str]) -> Optional[str]:
        return _strip_optional(value)


class TeamMemberPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    role: str
    team_year: int
    department: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    is_active: bool
    display_order: int


class TeamMemberAdminResponse(TeamMemberPublicResponse):
    created_at: datetime
    updated_at: datetime


class TeamMemberListResponse(BaseModel):
    items: List[TeamMemberPublicResponse]
    total: int
    skip: int
    limit: int


class TeamMemberAdminListResponse(BaseModel):
    items: List[TeamMemberAdminResponse]
    total: int
    skip: int
    limit: int


class MonthlyTrendItem(BaseModel):
    month: str
    total: int
    pending: int
    approved: int
    rejected: int


class TeamYearCount(BaseModel):
    team_year: int
    total: int
    active: int


class AnalyticsOverviewResponse(BaseModel):
    total_applications: int
    pending_applications: int
    approved_applications: int
    rejected_applications: int
    monthly_trends: List[MonthlyTrendItem]
    total_events: int
    published_events: int
    draft_events: int
    total_team_members: int
    active_team_members: int
    inactive_team_members: int
    team_by_year: List[TeamYearCount]


ContactSubmissionType = Literal[
    "Contact Message",
    "General Enquiry",
    "Query",
    "Partnership",
    "Event Registration",
]
ContactSubmissionStatus = Literal["New", "Pending", "Reviewed", "Resolved", "Rejected"]


class ContactSubmissionCreate(BaseModel):
    submission_type: ContactSubmissionType = "General Enquiry"
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    subject: str | None = Field(default=None, max_length=200)
    message: str = Field(..., min_length=5, max_length=2000)

    @field_validator("full_name", "message")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("phone", "subject")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ContactPublicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    submission_type: str
    full_name: str
    status: str
    created_at: datetime


class ContactAdminResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    submission_type: str
    full_name: str
    email: str
    phone: str | None
    subject: str | None
    message: str
    status: str
    is_read: bool
    admin_note: str | None
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ContactListResponse(BaseModel):
    items: list[ContactAdminResponse]
    total: int
    skip: int
    limit: int
    unread_count: int


class ContactUpdateRequest(BaseModel):
    status: ContactSubmissionStatus | None = None
    is_read: bool | None = None
    admin_note: str | None = Field(default=None, max_length=1000)


class EventPhotoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    image_url: str
    caption: str | None
    aspect_ratio: str
    display_order: int
    created_at: datetime


class EventPhotoListResponse(BaseModel):
    items: list[EventPhotoResponse]
    total: int
