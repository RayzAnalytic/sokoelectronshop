import os
from rest_framework import serializers
from .models import SupportEnquiry

ALLOWED_ATTACHMENT_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024  # 5 MB


def validate_attachment_file(file_obj):
    if not file_obj:
        return file_obj

    if file_obj.size > MAX_ATTACHMENT_BYTES:
        raise serializers.ValidationError("Attachment must be 5 MB or smaller.")

    ext = os.path.splitext(file_obj.name or "")[1].lower()
    if ext not in ALLOWED_ATTACHMENT_EXTENSIONS:
        raise serializers.ValidationError(
            "Unsupported file type. Allowed formats: JPG, PNG, WEBP, PDF."
        )

    pos = file_obj.tell()
    header = file_obj.read(16)
    file_obj.seek(pos)

    if ext == ".pdf":
        if not header.startswith(b"%PDF-"):
            raise serializers.ValidationError("Invalid PDF file.")
    elif ext in {".jpg", ".jpeg"}:
        if not header.startswith(b"\xff\xd8\xff"):
            raise serializers.ValidationError("Invalid JPEG image.")
    elif ext == ".png":
        if not header.startswith(b"\x89PNG\r\n\x1a\n"):
            raise serializers.ValidationError("Invalid PNG image.")
    elif ext == ".webp":
        if not (header[:4] == b"RIFF" and header[8:12] == b"WEBP"):
            raise serializers.ValidationError("Invalid WEBP image.")

    return file_obj


class SupportEnquiryCreateSerializer(serializers.ModelSerializer):
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = SupportEnquiry
        fields = [
            "full_name",
            "email",
            "phone",
            "order_reference",
            "enquiry_type",
            "category",
            "issue_subtype",
            "product_serial_or_imei",
            "subject",
            "message",
            "attachment",
            "website",
        ]

    def validate_website(self, value):
        if value and value.strip():
            raise serializers.ValidationError("Spam verification failed.")
        return ""

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Please enter your full name.")
        return cleaned

    def validate_subject(self, value):
        cleaned = value.strip()
        if len(cleaned) < 4:
            raise serializers.ValidationError("Subject must be at least 4 characters.")
        return cleaned

    def validate_message(self, value):
        cleaned = value.strip()
        if len(cleaned) < 15:
            raise serializers.ValidationError(
                "Please provide at least 15 characters describing your request."
            )
        return cleaned

    def validate_attachment(self, value):
        return validate_attachment_file(value)

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)


class SupportEnquiryReadSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    enquiry_type_label = serializers.CharField(
        source="get_enquiry_type_display", read_only=True
    )

    class Meta:
        model = SupportEnquiry
        fields = [
            "reference",
            "enquiry_type",
            "enquiry_type_label",
            "category",
            "category_label",
            "issue_subtype",
            "order_reference",
            "product_serial_or_imei",
            "subject",
            "message",
            "status",
            "status_label",
            "created_at",
            "updated_at",
        ]
