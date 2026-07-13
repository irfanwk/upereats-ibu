"use client";

import { useState, useEffect } from "react";
import { Save, Search, Pencil, X, Wallet, AlertCircle } from "lucide-react";

export default function BudgetPage() {
  const [budgets, setBudgets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const currentYear = new Date().getFullYear();

  const [formData, setFormData] = useState({
    id: null,
    department_id: "",
    fiscal_year: currentYear,
    initial_amount: 0
  });

  // 1. AMBIL DATA DARI BACKEND
  const fetchData = async () => {
    try {
      // Ambil Budget
      const resBudget = await fetch("http://localhost:8080/api/budgets");
      const dataBudget = await resBudget.json();
      setBudgets(dataBudget || []);

      // Ambil Departments untuk Dropdown
      const resDep = await fetch("http://localhost:8080/api/departments");
      const dataDep = await resDep.json();
      console.log("Data Departemen diterima:", dataDep); // Cek di console browser (F12)
      setDepartments(dataDep || []);
    } catch (error) {
      console.error("Gagal mengambil data:", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 2. FORMAT RUPIAH
  const formatIDR = (amount) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(amount);
  };

  // 3. VALIDASI & SIMPAN/UPDATE
  const handleSave = async () => {
    // Validasi
    if (!formData.department_id) return alert("Pilih Departemen terlebih dahulu!");
    if (formData.fiscal_year < currentYear) {
      return alert(`Tahun fiskal tidak boleh lebih kecil dari tahun sekarang (${currentYear})!`);
    }
    if (formData.initial_amount <= 0) {
      return alert("Initial amount harus lebih besar dari 0!");
    }

    try {
      const res = await fetch("http://localhost:8080/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          department_id: parseInt(formData.department_id),
          initial_amount: parseFloat(formData.initial_amount)
        }),
      });

      if (res.ok) {
        alert(formData.id ? "Anggaran diperbarui!" : "Anggaran berhasil disetup!");
        setFormData({ id: null, department_id: "", fiscal_year: currentYear, initial_amount: 0 });
        fetchData();
      } else {
        const err = await res.text();
        alert("Gagal: " + err);
      }
    } catch (error) {
      alert("Gagal terhubung ke server!");
    }
  };

  // 4. AKSI EDIT (Naikkan ke Form)
  const handleEdit = (b) => {
    setFormData({
      id: b.id,
      department_id: b.department_id.toString(),
      fiscal_year: b.fiscal_year,
      initial_amount: b.initial_amount
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 5. LOGIKA CARI
  const filteredBudgets = budgets.filter(b => 
    b.department_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.fiscal_year.toString().includes(searchTerm)
  );

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '2rem', fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#0c4a6e' }}>Setup Anggaran Prodi</h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b' }}>Kelola plafon anggaran tahunan per departemen.</p>
      </div>

      {/* FORM INPUT */}
      <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem', borderLeft: '4px solid #0077e6' }}>
        <h3 style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#0077e6', marginBottom: '1rem' }}>
          {formData.id ? "EDIT ANGGARAN" : "INPUT ANGGARAN BARU"}
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1.5fr auto', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>DEPARTEMEN</label>
            <select 
              value={formData.department_id} 
              onChange={(e) => setFormData({...formData, department_id: e.target.value})}
              style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem', backgroundColor: 'white' }}
            >
              <option value="">-- Pilih Departemen --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.code} - {d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>TAHUN FISKAL</label>
            <input 
              type="number" 
              value={formData.fiscal_year} 
              onChange={(e) => setFormData({...formData, fiscal_year: parseInt(e.target.value)})}
              style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} 
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>INITIAL AMOUNT (Rp)</label>
            <input 
              type="number" 
              value={formData.initial_amount} 
              onChange={(e) => setFormData({...formData, initial_amount: e.target.value})}
              style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} 
              placeholder="0"
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {formData.id && (
              <button onClick={() => setFormData({id: null, department_id: "", fiscal_year: currentYear, initial_amount: 0})} style={{ padding: '0.6rem', backgroundColor: '#f1f5f9', border: 'none', borderRadius: '0.4rem', cursor: 'pointer' }}><X size={18} /></button>
            )}
            <button onClick={handleSave} style={{ backgroundColor: '#0077e6', color: 'white', padding: '0.6rem 1.5rem', borderRadius: '0.4rem', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
              <Save size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div style={{ backgroundColor: 'white', padding: '0.8rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <Search size={18} style={{ color: '#64748b' }} />
        <input 
          type="text" 
          value={searchTerm} 
          onChange={(e) => setSearchTerm(e.target.value)} 
          style={{ flex: 1, border: 'none', outline: 'none', fontSize: '0.875rem' }} 
          placeholder="Cari berdasarkan departemen atau tahun..." 
        />
      </div>

      {/* TABEL ANGGARAN */}
      <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead style={{ backgroundColor: '#f0f9ff', color: '#0369a1', textAlign: 'left' }}>
            <tr>
              <th style={{ padding: '1rem' }}>Tahun</th>
              <th style={{ padding: '1rem' }}>Departemen</th>
              <th style={{ padding: '1rem' }}>Plafon Awal</th>
              <th style={{ padding: '1rem' }}>Sisa Saldo</th>
              <th style={{ padding: '1rem', textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredBudgets.length > 0 ? (
              filteredBudgets.map((b) => (
                <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 'bold' }}>{b.fiscal_year}</td>
                  <td style={{ padding: '1rem' }}>{b.department_name}</td>
                  <td style={{ padding: '1rem', color: '#0077e6' }}>{formatIDR(b.initial_amount)}</td>
                  <td style={{ padding: '1rem', color: '#166534', fontWeight: 'bold' }}>{formatIDR(b.current_balance)}</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button onClick={() => handleEdit(b)} style={{ background: '#e0f2fe', border: 'none', color: '#0077e6', padding: '0.4rem', borderRadius: '0.3rem', cursor: 'pointer' }}>
                      <Pencil size={14} />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>Data tidak ditemukan.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}