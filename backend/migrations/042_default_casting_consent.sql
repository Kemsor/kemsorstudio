UPDATE casting_application_settings
SET enabled=TRUE,
    terms_version='casting-consent-v1',
    terms='Kemsor Studios will use the details and links you submit to review your application and contact you about this casting call. Share only information you have permission to provide.'
WHERE id=1 AND enabled=FALSE AND terms='' AND terms_version='' AND updated_by IS NULL;
