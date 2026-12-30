// A shared classroom may have a different learner at the keyboard. A previous
// request or transcript is not part of the next learner's study context.
const STUDY_FIELDS = new Set(['displayName', 'gradeBand', 'track', 'currentSkill']);

export function studyProfileChange(profile, field, value, { hasConversation = false, loading = false } = {}) {
  if (!STUDY_FIELDS.has(field) || profile[field] === value) {
    return { changed: false, profile, confirmReset: false, clearLesson: false };
  }
  return {
    changed: true,
    profile: { ...profile, [field]: value },
    confirmReset: hasConversation || loading,
    // A manually selected track/skill no longer identifies the linked lesson.
    clearLesson: field === 'track' || field === 'currentSkill',
  };
}
