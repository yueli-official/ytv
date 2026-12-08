ALTER TABLE ytv_source_reviews
    DROP CONSTRAINT ytv_source_reviews_ads_check,
    ADD CONSTRAINT ytv_source_reviews_ads_check CHECK (ads IN ('','few','normal','many'));
