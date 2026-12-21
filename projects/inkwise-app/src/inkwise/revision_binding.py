"""Content pins shared by assessment, review, reservation and final write."""
from sqlalchemy import select

from inkwise.database import Job, RevisionAssessment, WritingRevision
from inkwise.errors import DomainError
from inkwise.rubrics import canonical, digest


def source_binding(job):
    return {"jobVersion": job.version, "textVersion": job.text_version, "textHash": digest(job.text),
            "reportHash": digest(canonical(job.result)), "reviewHash": digest(canonical(job.review)),
            "rubricHash": digest(canonical(job.rubric))}


def assert_source(job, revision):
    binding = source_binding(job)
    # Publishing a candidate may advance the Job version without changing text,
    # rubric, result or teacher review. These content pins must all still match.
    if revision.classroom_id != job.classroom_id or any(
        binding[key] != revision.source_binding.get(key) for key in binding if key != "jobVersion"
    ):
        raise DomainError("REVISION_SOURCE_CHANGED")


def assert_assessment_binding(db, child):
    """Recheck source pins before each provider reservation and final result write."""
    link = db.scalar(select(RevisionAssessment).where(
        RevisionAssessment.child_job_id == child.id, RevisionAssessment.tenant_id == child.tenant_id))
    if link is None:
        return
    parent = db.scalar(select(Job).where(Job.id == link.source_job_id, Job.tenant_id == link.tenant_id))
    revision = db.scalar(select(WritingRevision).where(WritingRevision.id == link.revision_id,
        WritingRevision.job_id == link.source_job_id, WritingRevision.tenant_id == link.tenant_id))
    if parent is None or revision is None or parent.status not in ('approved', 'published'):
        raise DomainError('REASSESSMENT_SOURCE_UNAVAILABLE')
    assert_source(parent, revision)
    pins = link.binding
    if (revision.status != 'confirmed' or revision.version != link.revision_version
            or revision.source_binding != pins['source'] or digest(revision.text) != pins['revisionTextHash']
            or child.classroom_id != link.classroom_id or parent.classroom_id != link.classroom_id
            or child.text_version != 1 or digest(child.text) != pins['revisionTextHash']
            or child.text_hash != pins['revisionTextHash'] or child.text != revision.text
            or digest(canonical(child.rubric)) != pins['rubricHash']
            or digest(canonical(child.payload)) != pins['payloadHash'] or child.image_id or child.ocr):
        raise DomainError('REASSESSMENT_BINDING_CHANGED')
