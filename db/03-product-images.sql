-- Store the local frontend image path in each product's existing JSON attributes.
-- Run this after 02-seed.sql when the database is already populated.
UPDATE products
SET attributes = attributes || jsonb_build_object(
    'image_url', CASE
        WHEN lower(name) LIKE '%rice%' THEN '/images/rice.jpng.webp'
        WHEN lower(name) LIKE '%oil%' THEN '/images/oil.jpng.webp'
        WHEN lower(name) LIKE '%salt%' THEN '/images/chinessalt.jpng.webp'
        WHEN lower(name) LIKE '%spice%' THEN '/images/spices.jpng.webp'
        WHEN lower(name) LIKE '%floor%' THEN '/images/floor.jpng.webp'
        ELSE '/images/spices.jpng.webp'
    END
)
WHERE NOT (attributes ? 'image_url');
