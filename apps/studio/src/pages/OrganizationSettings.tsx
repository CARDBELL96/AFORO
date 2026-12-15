import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Image as ImageIcon,
  Mail,
  Palette,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { api } from "../core";
import { uploadImage } from "../media";
import { initialsFor } from "../components/AccountMenu";
import "./connected-operations.css";

type Settings = { name: string; contactEmail: string | null; logoId: string | null };
type SettingsTab = "organizacion" | "identidad" | "entorno";

interface OrganizationSettingsProps {
  organizationId: string;
  organizationName: string;
  eventsCount: number;
  publishedCount: number;
  venuesCount: number;
  accountName?: string;
  accountEmail?: string;
  accountAvatar?: string;
  onOrganizationRenamed?: (name: string) => void;
  onOpenProfile?: () => void;
}

export default function OrganizationSettings({
  organizationId,
  organizationName,
  eventsCount,
  publishedCount,
  venuesCount,
  accountName,
  accountEmail,
  accountAvatar,
  onOrganizationRenamed,
  onOpenProfile,
}: OrganizationSettingsProps) {
  const [tab, setTab] = useState<SettingsTab>("organizacion");
  const [settings, setSettings] = useState<Settings>();
  const [nameInput, setNameInput] = useState(organizationName);
  const [contactInput, setContactInput] = useState("");
  const [savedLogo, setSavedLogo] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setError("");
    void api<Settings>("/studio/settings", { organizationId })
      .then((result) => {
        if (!active) return;
        setSettings(result);
        setNameInput(result.name);
        setContactInput(result.contactEmail ?? "");
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "No se pudo cargar la configuración.");
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    let active = true;
    setSavedLogo("");
    if (settings?.logoId) {
      void api<{ type: string; content: string }>("/studio/media/read", {
        organizationId,
        id: settings.logoId,
      })
        .then((image) => {
          if (active) setSavedLogo(`data:${image.type};base64,${image.content}`);
        })
        .catch(() => {
          if (active) setError("El logotipo guardado no pudo cargarse.");
        });
    }
    return () => {
      active = false;
    };
  }, [organizationId, settings?.logoId]);

  useEffect(() => {
    if (!pendingFile) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(pendingFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingFile]);

  function onFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setError("");
    setNotice("");
    if (!file) {
      setPendingFile(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Formato no compatible. Usa JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > 2_097_152) {
      setError("El logotipo supera el límite de 2 MiB.");
      event.target.value = "";
      return;
    }
    setPendingFile(file);
    setRemoveLogo(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setError("El nombre de la organización es obligatorio.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let logoId = removeLogo ? null : (settings.logoId ?? null);
      if (pendingFile) {
        logoId = await uploadImage(pendingFile, organizationId);
      }
      const updated = await api<Settings>("/studio/settings", {
        organizationId,
        settings: {
          name: trimmedName,
          contactEmail: contactInput.trim() || null,
          logoId,
        },
      });
      setSettings(updated);
      setNameInput(updated.name);
      setContactInput(updated.contactEmail ?? "");
      setPendingFile(null);
      setRemoveLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onOrganizationRenamed?.(updated.name);
      setNotice("Configuración organizacional guardada en API Core.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar la configuración.");
    } finally {
      setSaving(false);
    }
  }

  const displayedLogo = removeLogo ? "" : previewUrl || savedLogo;
  const orgInitials = initialsFor(nameInput || organizationName, "AF");

  return (
    <section className="studio-module" aria-label="Configuración de la organización">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <Building2 size={12} aria-hidden="true" /> ADMINISTRACIÓN DEL ESPACIO
          </span>
          <h1>
            Configuración<span>.</span>
          </h1>
          <p>
            {settings?.name ?? organizationName} · Identidad organizacional, logotipo y estado del
            entorno conectado
          </p>
        </div>
      </div>

      <div className="ops-switch settings-tabs" role="tablist" aria-label="Secciones de configuración">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "organizacion"}
          aria-pressed={tab === "organizacion"}
          className="secondary"
          onClick={() => {
            setTab("organizacion");
            setError("");
            setNotice("");
          }}
        >
          <Building2 size={14} aria-hidden="true" /> Organización
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "identidad"}
          aria-pressed={tab === "identidad"}
          className="secondary"
          onClick={() => {
            setTab("identidad");
            setError("");
            setNotice("");
          }}
        >
          <Palette size={14} aria-hidden="true" /> Identidad visual
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "entorno"}
          aria-pressed={tab === "entorno"}
          className="secondary"
          onClick={() => {
            setTab("entorno");
            setError("");
            setNotice("");
          }}
        >
          <ShieldCheck size={14} aria-hidden="true" /> Cuenta y entorno
        </button>
      </div>

      {error && (
        <p className="studio-banner studio-banner-error" role="alert">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {notice && (
        <p className="studio-banner studio-banner-ok" role="status">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      {!settings && !error ? (
        <section className="beta-panel">
          <p role="status">Cargando configuración de la organización…</p>
        </section>
      ) : (
        <>
          {tab === "organizacion" && settings && (
            <div className="studio-split-grid">
              <section className="beta-panel studio-panel-main">
                <h2>Datos generales</h2>
                <p className="panel-intro">
                  Estos datos identifican a tu organización en AFORO Studio y quedan persistidos en
                  PostgreSQL.
                </p>
                <form className="studio-form" onSubmit={save}>
                  <label>
                    Nombre de la organización
                    <input
                      name="name"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      required
                      maxLength={120}
                      placeholder="Nombre oficial de la productora u organización"
                    />
                  </label>
                  <label>
                    Correo de contacto organizacional
                    <span className="input-with-icon">
                      <Mail size={14} aria-hidden="true" />
                      <input
                        name="contactEmail"
                        type="email"
                        value={contactInput}
                        onChange={(e) => setContactInput(e.target.value)}
                        maxLength={254}
                        placeholder="contacto@organizacion.pe"
                      />
                    </span>
                  </label>
                  <div className="form-actions">
                    <button type="submit" className="primary" disabled={saving}>
                      {saving ? "Guardando…" : "Guardar organización"}
                    </button>
                  </div>
                </form>
              </section>

              <aside className="beta-panel studio-panel-side">
                <h2>Resumen del espacio</h2>
                <dl className="org-summary-list">
                  <div>
                    <dt>Identificador</dt>
                    <dd>
                      <code>{organizationId.slice(0, 8)}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Rol activo</dt>
                    <dd>
                      <span className="role-chip" data-role="ORGANIZER">
                        Organizador
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Eventos publicados</dt>
                    <dd>
                      {publishedCount} de {eventsCount}
                    </dd>
                  </div>
                  <div>
                    <dt>Recintos registrados</dt>
                    <dd>{venuesCount}</dd>
                  </div>
                  <div>
                    <dt>Moneda y zona horaria</dt>
                    <dd>PEN (S/) · America/Lima</dd>
                  </div>
                </dl>
                <p className="panel-footnote">
                  Campos fiscales, dirección comercial y preferencias de notificaciones requieren
                  ampliación de contratos en API Core.
                </p>
              </aside>
            </div>
          )}

          {tab === "identidad" && settings && (
            <div className="studio-split-grid">
              <section className="beta-panel studio-panel-main">
                <h2>Logotipo organizacional</h2>
                <p className="panel-intro">
                  Sube un logotipo en formato JPG, PNG o WebP (máximo 2 MiB). La vista previa se
                  actualiza antes de guardar.
                </p>
                <form className="studio-form" onSubmit={save}>
                  <input
                    ref={fileInputRef}
                    id="org-logo-file"
                    name="logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only-input"
                    onChange={onFileSelected}
                  />
                  <div className="upload-zone">
                    <div className="upload-zone-copy">
                      <ImageIcon size={20} aria-hidden="true" />
                      <div>
                        <strong>
                          {pendingFile
                            ? pendingFile.name
                            : removeLogo
                              ? "Logotipo marcado para retirar"
                              : settings.logoId
                                ? "Logotipo cargado en el servidor"
                                : "Sin logotipo cargado"}
                        </strong>
                        <small>JPG, PNG o WebP · hasta 2 MiB · relación cuadrada recomendada</small>
                      </div>
                    </div>
                    <div className="upload-zone-actions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={14} aria-hidden="true" />
                        {settings.logoId || pendingFile ? "Cambiar archivo" : "Seleccionar archivo"}
                      </button>
                      {(settings.logoId || pendingFile) && !removeLogo && (
                        <button
                          type="button"
                          className="danger-button"
                          onClick={() => {
                            setPendingFile(null);
                            setRemoveLogo(true);
                            if (fileInputRef.current) fileInputRef.current.value = "";
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Retirar
                        </button>
                      )}
                      {removeLogo && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setRemoveLogo(false)}
                        >
                          Deshacer retiro
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="primary" disabled={saving}>
                      {saving ? "Guardando…" : "Guardar identidad visual"}
                    </button>
                  </div>
                </form>
              </section>

              <aside className="beta-panel studio-panel-side">
                <h2>Previsualización</h2>
                <div className="brand-preview-card">
                  <div className="brand-preview-frame">
                    {displayedLogo ? (
                      <img src={displayedLogo} alt="Previsualización del logotipo" />
                    ) : (
                      <span className="brand-preview-monogram" aria-hidden="true">
                        {orgInitials}
                      </span>
                    )}
                  </div>
                  <div className="brand-preview-meta">
                    <strong>{nameInput.trim() || organizationName}</strong>
                    <small>{contactInput.trim() || "Sin correo de contacto registrado"}</small>
                    <span className="ops-pill" data-state={displayedLogo ? "Activo" : "Pendiente"}>
                      {pendingFile
                        ? "Vista previa sin guardar"
                        : displayedLogo
                          ? "Logotipo activo"
                          : "Monograma por defecto"}
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {tab === "entorno" && (
            <div className="studio-split-grid">
              <section className="beta-panel studio-panel-main">
                <h2>Servicios conectados</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Componente</th>
                        <th scope="col">Rol en el sistema</th>
                        <th scope="col">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>API Core</td>
                        <td>Catálogo, reservas, pagos simulados y accesos</td>
                        <td>
                          <span className="ops-pill" data-state="Activo">
                            Conectado
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td>Identity</td>
                        <td>Sesiones HttpOnly, roles y verificación</td>
                        <td>
                          <span className="ops-pill" data-state="Activo">
                            Conectado
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td>AFORO Access</td>
                        <td>Validación QR Ed25519 en puertas asignadas</td>
                        <td>
                          <span className="ops-pill" data-state="Activo">
                            Habilitado
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td>Pasarela de pagos real</td>
                        <td>Cobro bancario en producción</td>
                        <td>
                          <span className="ops-pill" data-state="Pendiente">
                            Modo simulado
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <aside className="beta-panel studio-panel-side">
                <h2>Tu cuenta de organizador</h2>
                <div className="account-summary-card">
                  <span className="avatar" aria-hidden="true">
                    {accountAvatar ? (
                      <img src={accountAvatar} alt="" />
                    ) : (
                      initialsFor(accountName, accountEmail)
                    )}
                  </span>
                  <div className="member-meta">
                    <strong>{accountName || "Organizador autenticado"}</strong>
                    <small>{accountEmail || "Sesión activa en API Core"}</small>
                  </div>
                </div>
                {onOpenProfile && (
                  <button type="button" className="secondary" onClick={onOpenProfile}>
                    <UserRound size={14} aria-hidden="true" /> Editar perfil y contraseña
                  </button>
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </section>
  );
}
