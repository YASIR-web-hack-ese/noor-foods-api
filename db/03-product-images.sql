-- Store the API image path in each product's JSON attributes.
-- Run after 02-seed.sql (or via scripts/sync_product_images.py).
UPDATE products
SET attributes = attributes || jsonb_build_object(
    'image_url', CASE
        WHEN lower(name) LIKE '%salt%' OR lower(name) LIKE '%sugar%'
            THEN '/images/chinessalt.jpng.webp'
        WHEN category_id = 1 THEN '/images/rice.jpng.webp'
        WHEN category_id = 2 THEN '/images/floor.jpng.webp'
        WHEN category_id = 3 THEN '/images/oil.jpng.webp'
        WHEN category_id = 4 THEN '/images/spices.jpng.webp'
        WHEN category_id = 5 THEN '/images/lentils.jpg'
        WHEN category_id = 6 THEN '/images/tea.jpg'
        WHEN category_id = 7 THEN '/images/dairy.jpg'
        WHEN category_id = 8 THEN '/images/snacks.jpg'
        WHEN category_id = 9 THEN '/images/beverages.jpg'
        WHEN category_id = 10 THEN '/images/household.jpg'
        WHEN category_id = 11 THEN '/images/frozen.jpg'
        ELSE '/images/rice.jpng.webp'
    END
);
