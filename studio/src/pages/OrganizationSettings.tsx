import {useEffect,useState,type FormEvent} from 'react';
import {api} from '../core';
import {uploadImage} from '../media';
import './connected-operations.css';

type Settings={name:string;contactEmail:string|null;logoId:string|null};
export default function OrganizationSettings({organizationId}:{organizationId:string}) {
  const [settings,setSettings]=useState<Settings>();
  const [logo,setLogo]=useState('');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;
    void api<Settings>('/studio/settings',{organizationId}).then(result=>{if(active)setSettings(result);})
      .catch(reason=>{if(active)setError(reason.message);});
    return ()=>{active=false;};
  },[organizationId]);
  useEffect(()=>{
    let active=true;
    setLogo('');
    if(settings?.logoId) void api<{type:string;content:string}>('/studio/media/read',{organizationId,id:settings.logoId})
      .then(image=>{if(active)setLogo('data:'+image.type+';base64,'+image.content);})
      .catch(()=>{if(active)setError('El logotipo no está disponible.');});
    return ()=>{active=false;};
  },[organizationId,settings?.logoId]);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    const file=values.get('logo');
    setSaving(true);setError('');setNotice('');
    try{
      let logoId=values.get('removeLogo')?null:settings?.logoId??null;
      if(file instanceof File && file.size)logoId=await uploadImage(file,organizationId);
      const updated=await api<Settings>('/studio/settings',{organizationId,settings:{
        name:String(values.get('name')),contactEmail:values.get('contactEmail')||null,logoId,
      }});
      setSettings(updated);
      (form.elements.namedItem('logo') as HTMLInputElement).value='';
      const remove=form.elements.namedItem('removeLogo') as HTMLInputElement|null;
      if(remove)remove.checked=false;
      setNotice('Configuración guardada.');
    }catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar la configuración.');}
    finally{setSaving(false);}
  }
  return <section className="connected-ops"><h2>Configuración</h2>
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {!settings&&!error&&<p role="status">Cargando organización…</p>}
    {settings&&<form className="connected-settings" onSubmit={save}>
      <label>Nombre de la organización<input name="name" defaultValue={settings.name} required maxLength={120}/></label>
      <label>Correo de contacto<input name="contactEmail" defaultValue={settings.contactEmail??''} type="email" maxLength={254}/></label>
      {logo&&<img src={logo} alt="Logotipo de la organización" width="96" height="96"/>}
      <label>Logotipo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp"/></label>
      {settings.logoId&&<label><input name="removeLogo" type="checkbox"/>Retirar logotipo</label>}
      <button className="primary" disabled={saving}>{saving?'Guardando…':'Guardar configuración'}</button>
    </form>}
  </section>;
}
