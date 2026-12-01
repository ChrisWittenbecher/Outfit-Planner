-- Regeltest: Wer darf was? Drei Personen (Erika gründet, Max tritt bei, Claudia ist fremd) und ein Gast. Jede Prüfung meldet OK oder bricht ab.
\set ON_ERROR_STOP 1
create or replace function public.ok(c boolean, msg text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', msg; end if; raise notice 'OK   %', msg; end $$;
grant execute on function public.ok(boolean, text) to authenticated, anon;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'a@x', '{"name":"Erika <b>"}'), ('00000000-0000-0000-0000-00000000000b', 'b@x', '{"name":"Max"}'), ('00000000-0000-0000-0000-00000000000c', 'c@x', '{}');
select ok((select name from profiles where id = '00000000-0000-0000-0000-00000000000a') = 'Erika b', 'Profil mit gesäubertem Namen angelegt');
select ok((select name from profiles where id = '00000000-0000-0000-0000-00000000000c') = 'Unbekannt', 'ohne Namen: „Unbekannt“');

-- Erika legt eine Gruppe an
set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
create temp table g as select * from create_group('Freundinnen');
select ok((select count(*) from groups) = 1, 'Erika sieht ihre Gruppe');
select ok((select count(*) from group_members) = 1, 'und ist Mitglied');
insert into storage.objects (bucket_id, name, owner_id) select 'posts', g.id || '/p1.jpg', '00000000-0000-0000-0000-00000000000a' from g;
insert into posts (id, group_id, title, image, items) select '11111111-1111-1111-1111-111111111111', g.id, 'Sommerlook', g.id || '/p1.jpg', '[{"name":"Hemd"}]' from g;
select ok((select count(*) from post_feed) = 1 and (select author_name from post_feed) = 'Erika b', 'Beitrag erscheint im Verlauf mit Namen');
do $$ begin insert into posts (group_id, title, image) select id, 'x', 'anderswo/p.jpg' from groups; raise exception 'FAIL: Bild außerhalb der Gruppe erlaubt'; exception when insufficient_privilege or check_violation then raise notice 'OK   Bild muss im Ordner der Gruppe liegen'; end $$;
do $$ begin insert into groups (name, owner) values ('heimlich', auth.uid()); raise exception 'FAIL: direkt Gruppe angelegt'; exception when insufficient_privilege then raise notice 'OK   Gruppen nur über create_group'; end $$;
do $$ begin insert into group_members (group_id, user_id) select id, '00000000-0000-0000-0000-00000000000c' from groups; raise exception 'FAIL: fremdes Mitglied eingetragen'; exception when insufficient_privilege then raise notice 'OK   Mitglieder nur über join_group'; end $$;
do $$ begin update groups set code = 'AAAAAAAA'; raise exception 'FAIL: Code direkt geändert'; exception when insufficient_privilege then raise notice 'OK   Code lässt sich nicht direkt setzen'; end $$;
do $$ begin update groups set owner = '00000000-0000-0000-0000-00000000000c'; raise exception 'FAIL: Besitz übertragen'; exception when insufficient_privilege then raise notice 'OK   Besitz lässt sich nicht übertragen'; end $$;

-- Claudia (fremd) sieht nichts
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select ok((select count(*) from groups) = 0 and (select count(*) from posts) = 0 and (select count(*) from post_feed) = 0 and (select count(*) from group_members) = 0, 'Fremde sehen weder Gruppe noch Beiträge noch Mitglieder');
select ok((select count(*) from profiles) = 1, 'Fremde sehen nur das eigene Profil');
select ok((select count(*) from storage.objects where bucket_id = 'posts') = 0, 'Fremde sehen keine Bilder');
do $$ begin insert into storage.objects (bucket_id, name, owner_id) select 'posts', (select id from g) || '/boese.jpg', auth.uid()::text; raise exception 'FAIL: fremdes Bild hochgeladen'; exception when insufficient_privilege then raise notice 'OK   Fremde können keine Bilder in die Gruppe laden'; end $$;
do $$ begin insert into ratings (post_id, stars) values ('11111111-1111-1111-1111-111111111111', 1); raise exception 'FAIL: Fremde bewerten'; exception when insufficient_privilege then raise notice 'OK   Fremde können nicht bewerten'; end $$;
do $$ begin perform join_group('FALSCH12'); raise exception 'FAIL: falscher Code'; exception when raise_exception then if sqlerrm = 'bad_code' then raise notice 'OK   falscher Code: bad_code'; else raise; end if; end $$;
insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-0000-0000-00000000000c/data.json', '00000000-0000-0000-0000-00000000000c');
do $$ begin insert into storage.objects (bucket_id, name, owner_id) values ('backups', '00000000-0000-0000-0000-00000000000a/data.json', auth.uid()::text); raise exception 'FAIL: fremde Sicherung'; exception when insufficient_privilege then raise notice 'OK   Sicherung nur im eigenen Ordner'; end $$;

-- Max tritt mit Code bei, bewertet, kommentiert
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
reset role; create temp table code as select code from groups; grant select on code, g to authenticated; set role authenticated;
select ok((select count(*) from storage.objects where bucket_id = 'backups') = 0, 'fremde Sicherungen sind unsichtbar');
select ok((join_group(lower((select code from code)))).name = 'Freundinnen', 'Beitritt mit Code (klein geschrieben)');
select ok((select count(*) from post_feed) = 1 and (select count(*) from profiles) = 2, 'Max sieht den Beitrag und Erikas Namen');
select ok((select count(*) from storage.objects where bucket_id = 'posts') = 1, 'und das Bild');
insert into ratings (post_id, stars) values ('11111111-1111-1111-1111-111111111111', 4);
insert into ratings (post_id, stars) values ('11111111-1111-1111-1111-111111111111', 5) on conflict (post_id, user_id) do update set stars = excluded.stars;
select ok((select avg_stars from post_feed) = 5 and (select ratings from post_feed) = 1 and (select my_stars from post_feed) = 5, 'Bewertung überschreibt die eigene');
do $$ begin insert into ratings (post_id, stars) values ('11111111-1111-1111-1111-111111111111', 6); raise exception 'FAIL: 6 Sterne'; exception when check_violation then raise notice 'OK   höchstens 5 Sterne'; end $$;
insert into comments (post_id, body) values ('11111111-1111-1111-1111-111111111111', 'Super!');
select ok((select comments from post_feed) = 1, 'Kommentar wird gezählt');
delete from posts where id = '11111111-1111-1111-1111-111111111111';
select ok((select count(*) from posts) = 1, 'Max kann Erikas Beitrag nicht löschen');
delete from group_members where user_id = '00000000-0000-0000-0000-00000000000a';
select ok((select count(*) from group_members) = 2, 'Max kann Erika nicht entfernen');
do $$ begin perform new_code((select id from g)); raise exception 'FAIL: new_code'; exception when raise_exception then raise notice 'OK   nur die Gründerin erzeugt neue Codes'; end $$;

-- Erika: sieht Bewertung, löscht Max' Kommentar, kann nicht austreten
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select ok((select avg_stars from post_feed) = 5 and (select my_stars from post_feed) is null, 'Erika sieht den Durchschnitt, ohne eigene Bewertung');
delete from comments;
select ok((select comments from post_feed) = 0, 'Gründerin löscht fremde Kommentare');
delete from group_members where user_id = auth.uid();
select ok((select count(*) from group_members) = 2, 'Gründerin kann nicht einfach austreten (sie löscht die Gruppe)');
select ok(length(new_code((select id from g))) = 8, 'neuer Code hat 8 Zeichen');
select ok((select code from groups) <> (select code from code), 'neuer Code ersetzt den alten');

-- Max tritt aus: sieht nichts mehr
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
delete from group_members where user_id = auth.uid();
select ok((select count(*) from groups) = 0 and (select count(*) from post_feed) = 0, 'nach dem Austritt ist alles unsichtbar');
do $$ begin perform join_group((select code from code)); raise exception 'FAIL: alter Code'; exception when raise_exception then raise notice 'OK   alter Code gilt nicht mehr'; end $$;

-- Gäste
reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);
do $$ begin perform count(*) from public.posts; raise exception 'FAIL: anon liest'; exception when insufficient_privilege then raise notice 'OK   Gäste lesen nichts'; end $$;
do $$ begin perform create_group('x'); raise exception 'FAIL: anon legt an'; exception when insufficient_privilege then raise notice 'OK   Gäste legen keine Gruppe an'; end $$;

-- Konto löschen: Erika
reset role; set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select delete_account();
reset role;
select ok((select count(*) from groups) = 0 and (select count(*) from posts) = 0 and (select count(*) from profiles where id = '00000000-0000-0000-0000-00000000000a') = 0 and (select count(*) from ratings) = 0, 'Konto löschen nimmt Gruppen, Beiträge, Bewertungen und Profil mit');
