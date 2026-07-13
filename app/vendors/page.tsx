"use client";

import { useState, useEffect } from "react";
import { Search, Pencil, Save, X, RefreshCw } from "lucide-react";

export default function VendorPage() {
  const [vendors, setVendors] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  // State untuk form (tambah & edit)
  const [formData, setFormData] = useState({
    id: null, // Digunakan untuk menandai apakah sedang Edit atau Tambah baru
    name: "",
    contact_info: "",
    address: "",
    is_active: true
  });

  // 1. AMBIL DATA DARI GOLANG
  const fetchVendors = async () => {
    try {
      const response = await fetch("http://localhost:8080/api/vendors");
      const data = await response.json();
      setVendors(data || []);
    } catch (error) {
      console.error("Gagal mengambil data:", error);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  // 2. LOGIKA PENCARIAN (BERFUNGSI)
  const filteredVendors = vendors.filter((v) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      v.name.toLowerCase().includes(searchLower) ||
      v.contact_info.toLowerCase().includes(searchLower) ||
      v.address?.toLowerCase().includes(searchLower)
    );
  });

  // 3. LOGIKA EDIT (MENAIKKAN DATA KE FORM)
  const handleEdit = (vendor) => {
    setFormData({
      id: vendor.id,
      name: vendor.name,
      contact_info: vendor.contact_info,
      address: vendor.address,
      is_active: vendor.is_active
    });
    // Scroll otomatis ke atas agar user sadar sedang mode edit
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 4. LOGIKA SIMPAN / UPDATE
  const handleSave = async () => {
  if (!formData.name) return alert("Nama vendor wajib diisi!");

  try {
    const response = await fetch("http://localhost:8080/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // formData sekarang membawa 'id'. Jika sedang edit, id berisi angka. 
      // Jika tambah baru, id bernilai null/0.
      body: JSON.stringify(formData), 
    });

    if (response.ok) {
      alert(formData.id ? "Data Berhasil Diperbarui!" : "Vendor Berhasil Ditambah!");
      // Reset Form ke kondisi awal (tambah baru)
      setFormData({ id: null, name: "", contact_info: "", address: "", is_active: true });
      fetchVendors(); // Refresh tabel
    }
  } catch (error) {
    alert("Gagal terhubung ke server!");
  }
};

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '2rem', fontFamily: 'sans-serif' }}>
      
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#0c4a6e', margin: 0 }}>Master Vendor</h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b' }}>Kelola daftar penyedia catering UPEReats.</p>
      </div>

      {/* FORM INPUT (TAMBAH & EDIT) */}
      <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem', borderLeft: '4px solid #0077e6' }}>
        <h3 style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#0077e6', marginBottom: '1rem' }}>
          {formData.id ? "MODAL EDIT VENDOR (ID: " + formData.id + ")" : "TAMBAH VENDOR BARU"}
        </h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 150px', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>NAME</label>
              <input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} placeholder="Nama Vendor" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>CONTACT INFO</label>
              <input type="text" value={formData.contact_info} onChange={(e) => setFormData({...formData, contact_info: e.target.value})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} placeholder="No. HP / Email" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>STATUS</label>
              <select value={formData.is_active ? "true" : "false"} onChange={(e) => setFormData({...formData, is_active: e.target.value === "true"})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem', backgroundColor: 'white' }}>
                <option value="true">Aktif</option>
                <option value="false">Non-Aktif</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>ADDRESS</label>
              <textarea value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem', minHeight: '80px', fontFamily: 'inherit' }} placeholder="Alamat lengkap..." />
            </div>
            <div style={{ paddingTop: '1.6rem', display: 'flex', gap: '0.5rem' }}>
              {formData.id && (
                <button onClick={() => setFormData({id: null, name: "", contact_info: "", address: "", is_active: true})} style={{ backgroundColor: '#64748b', color: 'white', padding: '1rem', borderRadius: '0.4rem', border: 'none', cursor: 'pointer', height: '80px' }}>
                  BATAL
                </button>
              )}
              <button onClick={handleSave} style={{ backgroundColor: '#0077e6', color: 'white', padding: '1rem 2rem', borderRadius: '0.4rem', border: 'none', cursor: 'pointer', fontWeight: 'bold', height: '80px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Save size={20} /> {formData.id ? "UPDATE" : "SIMPAN"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH BAR (BERFUNGSI) */}
      <div style={{ backgroundColor: 'white', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <Search size={18} style={{ color: '#64748b' }} />
        <input 
          type="text" 
          value={searchTerm} 
          onChange={(e) => setSearchTerm(e.target.value)} 
          style={{ flex: 1, padding: '0.5rem', border: 'none', outline: 'none', fontSize: '0.875rem' }} 
          placeholder="Cari berdasarkan nama, kontak, atau alamat..." 
        />
        {searchTerm && <X size={18} onClick={() => setSearchTerm("")} style={{ cursor: 'pointer', color: '#94a3b8' }} />}
      </div>

      {/* TABEL DATA */}
      <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead style={{ backgroundColor: '#f0f9ff', color: '#0369a1', textAlign: 'left' }}>
            <tr>
              <th style={{ padding: '1rem' }}>Nama</th>
              <th style={{ padding: '1rem' }}>Kontak</th>
              <th style={{ padding: '1rem' }}>Alamat</th>
              <th style={{ padding: '1rem', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '1rem', textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredVendors.length > 0 ? (
              filteredVendors.map((v) => (
                <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: '500' }}>{v.name}</td>
                  <td style={{ padding: '1rem' }}>{v.contact_info}</td>
                  <td style={{ padding: '1rem' }}>{v.address}</td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 'bold', backgroundColor: v.is_active ? '#dcfce7' : '#f1f5f9', color: v.is_active ? '#166534' : '#64748b' }}>
                      {v.is_active ? "Aktif" : "Non-Aktif"}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button 
                      onClick={() => handleEdit(v)}
                      style={{ background: '#e0f2fe', border: 'none', color: '#0077e6', padding: '0.5rem', borderRadius: '0.3rem', cursor: 'pointer' }}
                    >
                      <Pencil size={16} />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                  {searchTerm ? "Vendor tidak ditemukan" : "Tidak ada data vendor."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}