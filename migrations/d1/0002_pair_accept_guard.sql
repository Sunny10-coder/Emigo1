-- An activation must claim a pending request, including when two requests race.
drop trigger if exists partner_links_accept_guard;

create trigger partner_links_accept_guard
before update of status on partner_links
when new.status = 'active' and old.status <> 'pending'
begin
  select raise(abort, 'pair_not_pending');
end;
