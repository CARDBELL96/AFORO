SELECT json_build_object('sectors', count(*), 'capacity', sum(capacity), 'sold', sum(sold_count),
 'held', sum(active_holds_count), 'stockHash', md5(string_agg(
 concat_ws(':',event_id,sector_id,capacity,sold_count,active_holds_count),',' ORDER BY event_id,sector_id)))
FROM sector_inventory;
