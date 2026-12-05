# Supabase Database Migrations

Folder ini disiapkan untuk menyimpan SQL migrations resmi yang dikelola oleh Supabase CLI (`supabase/`).

## Workflow

Untuk menarik schema dari remote project atau membuat migrasi baru:

```bash
# Link project (sekali saja)
supabase link --project-ref <project-ref>

# Tarik schema saat ini sebagai baseline migration
supabase db pull

# Buat migrasi baru
supabase migration new <nama_migrasi>
```

Tabel inti yang digunakan oleh portal:
- `profiles` — Profil pengguna dan `role` (`admin`, `ppl`, `pml`, `pengolahan`)
- `assignments` — Penugasan wilayah per pengguna (`idkec`, `iddesa`)
- `master_wilayah` — Referensi master kecamatan & desa
- `otc_tokens` — Token one-time-code SSO legacy (jika digunakan)
