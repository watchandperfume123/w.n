-- ============================================================================
-- W.N. FASHION - Optional Reference Categories Seed (NO fake products/orders)
-- Run ONLY if you want starter Clothing & Shoes categories for Men/Women/Kids.
-- Safe to re-run (uses ON CONFLICT DO NOTHING).
-- ============================================================================

insert into public.categories (name, slug, department, product_type, description, sort_order) values
  -- Men Clothing
  ('Shirts & Tops', 'men-shirts-tops', 'men', 'clothing', 'Tailored dress shirts, casual shirts, and polos.', 1),
  ('Kurta & Shalwar Kameez', 'men-eastern-wear', 'men', 'clothing', 'Refined eastern menswear and festive suits.', 2),
  ('Trousers & Denim', 'men-trousers-denim', 'men', 'clothing', 'Chinos, tailored trousers, and everyday denim.', 3),
  ('Outerwear & Blazers', 'men-outerwear', 'men', 'clothing', 'Structured jackets, coats, and blazers.', 4),
  -- Women Clothing
  ('Pret & Unstitched', 'women-pret-unstitched', 'women', 'clothing', 'Contemporary ready-to-wear and luxury fabrics.', 1),
  ('Dresses & Western', 'women-dresses-western', 'women', 'clothing', 'Modern silhouettes, dresses, and tops.', 2),
  ('Co-ords & Abayas', 'women-coords-abayas', 'women', 'clothing', 'Refined modestwear and matched sets.', 3),
  ('Bottoms & Shawls', 'women-bottoms-shawls', 'women', 'clothing', 'Wide-leg trousers, culottes, and seasonal shawls.', 4),
  -- Kids Clothing
  ('Boys Apparel', 'kids-boys-clothing', 'kids', 'clothing', 'Comfortable eastern and western wear for boys.', 1),
  ('Girls Apparel', 'kids-girls-clothing', 'kids', 'clothing', 'Playful and festive outfits for girls.', 2),
  ('Baby & Toddler', 'kids-baby-toddler', 'kids', 'clothing', 'Soft essentials for little ones.', 3),
  -- Men Shoes
  ('Formal Leather Shoes', 'men-formal-shoes', 'men', 'shoes', 'Oxfords, derbies, and loafers.', 1),
  ('Sneakers & Casual', 'men-sneakers-casual', 'men', 'shoes', 'Daily sneakers and versatile slip-ons.', 2),
  ('Sandals & Peshawari', 'men-sandals-eastern', 'men', 'shoes', 'Handcrafted sandals and eastern footwear.', 3),
  -- Women Shoes
  ('Heels & Mules', 'women-heels-mules', 'women', 'shoes', 'Evening heels, block heels, and mules.', 1),
  ('Flats & Khussas', 'women-flats-khussas', 'women', 'shoes', 'Embroidered khussas and minimalist flats.', 2),
  ('Sneakers & Boots', 'women-sneakers-boots', 'women', 'shoes', 'Everyday sneakers and seasonal boots.', 3),
  -- Kids Shoes
  ('Boys Footwear', 'kids-boys-shoes', 'kids', 'shoes', 'Durable sneakers, school shoes, and sandals.', 1),
  ('Girls Footwear', 'kids-girls-shoes', 'kids', 'shoes', 'Ballerinas, festive shoes, and sneakers.', 2)
on conflict (slug) do nothing;
