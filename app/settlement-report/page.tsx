"use client";
import React, { useState, useEffect } from "react";
import { Calculator, FileText, Calendar, DollarSign, Activity } from "lucide-react";

export default function SettlementReportPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [purchaseDetails, setPurchaseDetails] = useState<any>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      if (parsedUser.role && parsedUser.role.toLowerCase() === "asset") {
        setUser(parsedUser);
        fetchReport();
      } else {
        alert("Akses ditolak.");
        window.location.href = "/login";
      }
    } else {
      window.location.href = "/login";
    }
  }, []);

  const fetchReport = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/settlement-report");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (error) {
      console.error("Failed to fetch report:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestClick = (req: any) => {
    setSelectedRequest(req);
    fetchPurchaseDetails(req.request_id);
    setIsModalOpen(true);
  };

  const fetchPurchaseDetails = async (requestId: number) => {
    try {
      const res = await fetch(`http://localhost:8080/api/purchase-details/${requestId}`);
      if (res.ok) {
        const data = await res.json();
        setPurchaseDetails(data);
      }
    } catch (err) {
      console.error("Fetch purchase details error:", err);
    }
  };

  const fetchPreviewData = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/settlement-report/preview");
      const json = await res.json();
      if (json.error) {
        alert(json.error);
        return;
      }
      setPreviewData(json);
      setIsCreateModalOpen(true);
    } catch (err) {
      console.error(err);
      alert("Gagal memuat pratinjau settlement report.");
    }
  };

  const handleLinkUMK = async () => {
    if (!previewData || !previewData.open_umk) return;
    if (!confirm("Tautkan seluruh request berstatus SETTLED ke UMK yang open?")) return;

    try {
      const res = await fetch("http://localhost:8080/api/settlement-report/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cash_advance_id: previewData.open_umk.id })
      });
      if (res.ok) {
        alert("Berhasil menghubungkan request ke UMK!");
        setIsCreateModalOpen(false);
        fetchReport();
      } else {
        alert("Gagal menghubungkan UMK.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatPeriod = (start: string, end: string) => {
    if (!start || !end) return "N/A";
    const dateOptions: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
    const dStart = new Date(start).toLocaleDateString('id-ID', dateOptions);
    const dEnd = new Date(end).toLocaleDateString('id-ID', dateOptions);
    return dStart === dEnd ? dStart : `${dStart} - ${dEnd}`;
  };

  const handleDownloadPDF = async () => {
    const element = document.getElementById("pdf-content");
    if (!element) return;
    
    try {
      // Beralih ke html-to-image karena html2canvas belum mendukung warna Tailwind modern (lab/oklch)
      const htmlToImageModule = await import("html-to-image");
      const toPng = htmlToImageModule.toPng || (htmlToImageModule as any).default?.toPng;
      
      const jsPDFModule = await import("jspdf");
      const jsPDF = jsPDFModule.jsPDF || (jsPDFModule as any).default?.jsPDF || (jsPDFModule as any).default || jsPDFModule;

      // Hapus batasan scroll sementara untuk menangkap seluruh tinggi konten
      element.classList.remove("overflow-y-auto");
      element.style.maxHeight = "none";
      
      // Beri waktu sejenak (100ms) agar browser me-render ulang layout DOM yang baru (reflow)
      await new Promise(resolve => setTimeout(resolve, 100));

      // Render menggunakan html-to-image dengan resolusi tinggi
      const imgData = await toPng(element, { pixelRatio: 2, backgroundColor: '#ffffff' });

      const pdf = new jsPDF("p", "mm", "a4");
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      // Dapatkan dimensi asli elemen untuk menghitung proporsi gambar
      const elementWidth = element.scrollWidth || element.offsetWidth;
      const elementHeight = element.scrollHeight || element.offsetHeight;
      const imgHeight = (elementHeight * pdfWidth) / elementWidth;
      
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
      heightLeft -= pageHeight;

      // Jika gambar lebih panjang dari 1 halaman A4, potong ke halaman berikutnya
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, pdfWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`Settlement_Report_${new Date().getTime()}.pdf`);
    } catch (error: any) {
      console.error("Gagal membuat PDF", error);
      alert(`Gagal mencetak PDF.\n\nDetail Error: ${error?.message || error}`);
    } finally {
      // Kembalikan style scroll
      if (element) {
        element.classList.add("overflow-y-auto");
        element.style.maxHeight = "";
      }
    }
  };

  if (loading) {
    return <div className="p-6">Loading report...</div>;
  }

  if (!data?.has_open_umk) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6">Settlement Report</h1>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center">
          <p className="text-slate-500">Saat ini tidak ada Cash Advance (UMK) yang berstatus OPEN.</p>
        </div>
      </div>
    );
  }

  const { umk, total_spending, remaining_balance, purchases } = data;

  const daysId: { [key: string]: string } = {
    "Sunday": "Minggu", "Monday": "Senin", "Tuesday": "Selasa", 
    "Wednesday": "Rabu", "Thursday": "Kamis", "Friday": "Jumat", "Saturday": "Sabtu"
  };

  const getWeekOfMonth = (dateString: string) => {
    const date = new Date(dateString);
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const weekNumber = Math.ceil((date.getDate() + firstDay.getDay()) / 7);
    const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    return `Pekan ${weekNumber} - ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
  };

  const groupedDetails: any = {};
  if (previewData?.detail_table) {
    previewData.detail_table.forEach((item: any) => {
      if (!groupedDetails[item.institution]) groupedDetails[item.institution] = {};
      const weekKey = getWeekOfMonth(item.event_date);
      if (!groupedDetails[item.institution][weekKey]) groupedDetails[item.institution][weekKey] = [];
      groupedDetails[item.institution][weekKey].push(item);
    });
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Settlement Report</h1>
        <button 
          onClick={fetchPreviewData}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-blue-200 transition"
        >
          Create Settlement Report
        </button>
      </div>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="bg-blue-100 p-3 rounded-xl text-blue-600">
            <Calculator size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total UMK (Open)</p>
            <h3 className="text-xl font-black text-slate-800">Rp {umk.amount_requested?.toLocaleString('id-ID')}</h3>
            <p className="text-xs text-slate-500 mt-1">{umk.description} ({umk.request_date})</p>
            {umk.penerima_name && <p className="text-xs text-blue-600 font-semibold mt-1">Penerima: {umk.penerima_name}</p>}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="bg-amber-100 p-3 rounded-xl text-amber-600">
            <Activity size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Pembelanjaan</p>
            <h3 className="text-xl font-black text-slate-800">Rp {total_spending?.toLocaleString('id-ID')}</h3>
            <p className="text-xs text-slate-500 mt-1">Sejak {umk.request_date}</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className={`${remaining_balance >= 0 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'} p-3 rounded-xl`}>
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sisa UMK</p>
            <h3 className={`text-xl font-black ${remaining_balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              Rp {remaining_balance?.toLocaleString('id-ID')}
            </h3>
            <p className="text-xs text-slate-500 mt-1">Status saat ini</p>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
          <FileText size={18} className="text-slate-500" />
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Rincian Pembelanjaan</h2>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold tracking-widest">
            <tr><th className="px-6 py-4">Request Code</th><th className="px-6 py-4">Purchase Date</th><th className="px-6 py-4">Vendor</th><th className="px-6 py-4 text-right">Grand Total</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases && purchases.length > 0 ? (
              purchases.map((p: any, i: number) => (
                <tr key={i} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 font-bold text-blue-600 cursor-pointer hover:underline" onClick={() => handleRequestClick(p)}>{p.request_code}</td><td className="px-6 py-4 text-slate-600"><div className="flex items-center gap-2"><Calendar size={14} className="text-slate-400" />{p.purchase_date?.substring(0,10)}</div></td><td className="px-6 py-4 text-slate-800">{p.vendor_name || '-'}</td><td className="px-6 py-4 text-right font-semibold text-slate-800">Rp {p.grand_total?.toLocaleString('id-ID')}</td></tr>
              ))
            ) : (
              <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">Belum ada pembelanjaan yang tercatat sejak UMK dibuka.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal View Settlement Detail */}
      {isModalOpen && selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex justify-between items-center bg-white flex-shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Settlement Detail: {selectedRequest.request_code}</h2>
                <p className="text-xs text-slate-400 italic">Event: {selectedRequest.event_name} | Date: {selectedRequest.event_date}</p>
              </div>
              <button onClick={() => { setIsModalOpen(false); setSelectedRequest(null); setPurchaseDetails(null); }} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
            </div>

            <div className="p-8 overflow-y-auto">
              {/* Detail Purchase */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Detail Purchase</h3>
                {purchaseDetails ? (
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <p className="text-sm text-slate-700 mb-1"><strong>Vendor:</strong> {selectedRequest.vendor_name || 'N/A'}</p>
                    <p className="text-sm text-slate-700 mb-1"><strong>Date:</strong> {purchaseDetails.purchase_detail?.purchase_date || 'N/A'}</p>
                    <p className="text-sm text-slate-700 mb-4"><strong>Total:</strong> Rp {purchaseDetails.purchase_detail?.grand_total?.toLocaleString('id-ID') || '0'}</p>
                    <div>
                      <h4 className="font-medium text-sm text-slate-800 mb-2">Items:</h4>
                      <ul className="list-disc list-inside text-sm text-slate-600 space-y-1 bg-white p-3 rounded border border-slate-200">
                        {purchaseDetails.items?.map((item: any, idx: number) => (
                          <li key={idx}>{item.menu_name} - Qty: {item.qty} - Price: Rp {item.unit_price?.toLocaleString('id-ID')}</li>
                        )) || <li>No items</li>}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 bg-slate-50 p-4 rounded-lg italic">Memuat rincian pembelian...</p>
                )}

                {/* Tampilkan dokumen yang sudah diupload */}
                {purchaseDetails?.documents && purchaseDetails.documents.length > 0 && (
                  <div className="mt-8 border-t border-slate-100 pt-6">
                    <h4 className="font-medium mb-4 text-slate-800">Uploaded Documents:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {purchaseDetails.documents.map((doc: any, docIdx: number) => (
                        <div key={docIdx} className="bg-green-50 border border-green-200 rounded-lg p-3 flex flex-col justify-between">
                          <div>
                            <span className="font-bold text-green-800 text-xs uppercase tracking-wider">{doc.category.replace('_', ' ')}</span>
                            <p className="text-sm text-green-700 mt-1 truncate" title={doc.file_name}>{doc.file_name}</p>
                          </div>
                          <span className="text-[10px] font-bold text-green-600 mt-2 bg-green-100 w-fit px-2 py-0.5 rounded">UPLOADED</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 bg-slate-50 border-t flex justify-end gap-3 flex-shrink-0">
              <button onClick={() => { setIsModalOpen(false); setSelectedRequest(null); setPurchaseDetails(null); }} className="px-6 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm">TUTUP</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Create Settlement Report */}
      {isCreateModalOpen && previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex justify-between items-center bg-white flex-shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Pratinjau Settlement Report</h2>
                <p className="text-xs text-slate-500 mt-1">UMK Target: <strong>{previewData.open_umk?.description}</strong> (Sisa Saldo: Rp {remaining_balance?.toLocaleString('id-ID')})</p>
              </div>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
            </div>

            <div id="pdf-content" className="p-8 overflow-y-auto space-y-8 bg-slate-50">
              {/* Tabel 1: Summary */}
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50">
                  <h3 className="font-bold text-slate-800 text-center uppercase tracking-widest text-sm">
                    Rekap Biaya Konsumsi Universitas Pertamina<br/>
                    <span className="text-slate-500 text-xs mt-1 block">Periode {formatPeriod(previewData.period_start, previewData.period_end)}</span>
                  </h3>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="bg-blue-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-widest">
                    <tr>
                      <th className="px-6 py-3 w-16 text-center border-r border-slate-200">No</th>
                      <th className="px-6 py-3 border-r border-slate-200">Nama Direktorat/Fungsi/Fakultas/Prodi</th>
                      <th className="px-6 py-3 text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewData.summary_table?.length > 0 ? (
                      previewData.summary_table.map((row: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="px-6 py-3 text-center text-slate-500 border-r border-slate-100">{idx + 1}</td>
                          <td className="px-6 py-3 font-medium text-slate-700 border-r border-slate-100">{row.institution}</td>
                          <td className="px-6 py-3 text-right font-bold text-slate-800">Rp {row.total_amount?.toLocaleString('id-ID')}</td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan={3} className="px-6 py-6 text-center text-slate-500 italic">Tidak ada data request berstatus SETTLED yang belum dihubungkan.</td></tr>
                    )}
                  </tbody>
                  {previewData.summary_table?.length > 0 && (
                    <tfoot className="bg-slate-50 font-black text-slate-800 border-t border-slate-200">
                      <tr>
                        <td colSpan={2} className="px-6 py-3 text-right uppercase text-xs tracking-wider border-r border-slate-200">Total Keseluruhan:</td>
                        <td className="px-6 py-3 text-right text-blue-600 text-base">
                          Rp {previewData.summary_table.reduce((sum: number, r: any) => sum + r.total_amount, 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Tempat Tanda Tangan */}
              <div className="flex justify-end mt-8 mb-4 px-8">
                <div className="text-center min-w-[200px]">
                  <p className="text-sm text-slate-700 mb-20">Penerima UMK</p>
                  <p className="font-bold text-slate-800 uppercase text-sm">
                    {previewData.open_umk?.penerima_name || "( ________________________ )"}
                  </p>
                </div>
              </div>

              {/* Tabel 2: Rincian per Pekan */}
              {Object.keys(groupedDetails).length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden mt-8">
                  <div className="p-4 border-b border-slate-100 bg-slate-50">
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider text-center">
                      Rincian Biaya Konsumsi per Institusi
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead className="bg-slate-100 text-slate-600 uppercase font-bold tracking-wider">
                        <tr>
                          <th className="px-3 py-2 border border-slate-200 text-center">No</th>
                          <th className="px-3 py-2 border border-slate-200">Hari</th>
                          <th className="px-3 py-2 border border-slate-200">Tanggal</th>
                          <th className="px-3 py-2 border border-slate-200">Jenis Konsumsi</th>
                          <th className="px-3 py-2 border border-slate-200">Uraian</th>
                          <th className="px-3 py-2 border border-slate-200 text-center">Qty (Pax)</th>
                          <th className="px-3 py-2 border border-slate-200 text-right">Harga Satuan</th>
                          <th className="px-3 py-2 border border-slate-200 text-right">Admin Bank</th>
                          <th className="px-3 py-2 border border-slate-200 text-right">Total</th>
                          <th className="px-3 py-2 border border-slate-200">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(groupedDetails).map(([institution, weeks]: any) => (
                          <React.Fragment key={institution}>
                            {/* Baris Nama Institusi (Kuning) */}
                            <tr>
                              <td colSpan={10} className="px-3 py-2 font-black text-slate-900 bg-yellow-200 border border-slate-300 uppercase tracking-widest text-xs">
                                {institution}
                              </td>
                            </tr>
                            {Object.entries(weeks).map(([weekName, items]: any) => {
                              let weekTotal = 0;
                              return (
                                <React.Fragment key={weekName}>
                                  {items.map((item: any, itemIdx: number) => {
                                    weekTotal += item.total;
                                    return (
                                      <tr key={itemIdx} className="hover:bg-slate-50">
                                        <td className="px-3 py-2 border border-slate-200 text-center text-slate-500">{itemIdx + 1}</td>
                                        <td className="px-3 py-2 border border-slate-200">{daysId[item.day_name] || item.day_name}</td>
                                        <td className="px-3 py-2 border border-slate-200 whitespace-nowrap">{new Date(item.event_date).toLocaleDateString('id-ID')}</td>
                                        <td className="px-3 py-2 border border-slate-200">{item.consumption_type?.replace(/_/g, ' ') || '-'}</td>
                                        <td className="px-3 py-2 border border-slate-200 font-medium text-slate-700">{item.event_name}</td>
                                        <td className="px-3 py-2 border border-slate-200 text-center">{item.qty}</td>
                                        <td className="px-3 py-2 border border-slate-200 text-right">Rp {item.harga_satuan?.toLocaleString('id-ID')}</td>
                                        <td className="px-3 py-2 border border-slate-200 text-right">Rp {item.other_fees?.toLocaleString('id-ID')}</td>
                                        <td className="px-3 py-2 border border-slate-200 text-right font-semibold text-slate-800">Rp {item.total?.toLocaleString('id-ID')}</td>
                                        <td className="px-3 py-2 border border-slate-200 text-xs text-slate-600">{item.vendor_name}</td>
                                      </tr>
                                    );
                                  })}
                                  {/* Subtotal Pekan */}
                                  <tr className="bg-blue-50">
                                    <td colSpan={8} className="px-3 py-2 border border-slate-200 text-right font-bold text-slate-600 uppercase text-[10px] tracking-wider">
                                      Subtotal {weekName}
                                    </td>
                                    <td className="px-3 py-2 border border-slate-200 text-right font-black text-blue-600">
                                      Rp {weekTotal.toLocaleString('id-ID')}
                                    </td>
                                    <td className="px-3 py-2 border border-slate-200"></td>
                                  </tr>
                                </React.Fragment>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 bg-white border-t flex justify-end gap-3 flex-shrink-0">
              <button onClick={handleDownloadPDF} className="px-6 py-2 text-sm font-bold text-blue-600 hover:text-blue-800 bg-blue-50 border border-blue-200 rounded-lg shadow-sm">CETAK PDF</button>
              <button onClick={() => setIsCreateModalOpen(false)} className="px-6 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm">BATAL</button>
              <button 
                onClick={handleLinkUMK} 
                disabled={!previewData.summary_table || previewData.summary_table.length === 0}
                className="px-8 py-2 text-sm font-black text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-md shadow-green-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                SIMPAN & HUBUNGKAN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}