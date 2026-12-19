-- storeforce – Etappe 2 (Teil 1): weitere Rollen (Block 2).
-- Eigene Datei, weil neue Enum-Werte erst nach dem Abschluss der Transaktion nutzbar sind.
alter type public.app_role add value if not exists 'sales_manager';
alter type public.app_role add value if not exists 'regional_manager';
alter type public.app_role add value if not exists 'shop_manager';
alter type public.app_role add value if not exists 'shop_employee';
