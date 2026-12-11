import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BarChart3, Download, FileSpreadsheet, FileText, Shield } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import { useToast } from '../../context/ToastContext';

const REPORT_TYPES = [
  { id: 'daily', label: 'Daily Fee Collection' },
  { id: 'monthly', label: 'Monthly Fee Collection' },
  { id: 'annual', label: 'Annual Fee Collection' },
  { id: 'department', label: 'Department-wise Collection' },
  { id: 'semester', label: 'Semester-wise Collection' },
  { id: 'pending', label: 'Student-wise Pending Fees' },
  { id: 'verified', label: 'Verified Payment Report' },
  { id: 'failed', label: 'Failed Payment Report' },
];

export default function AdminReportsPage() {
  const toast = useToast();
  const [section, setSection] = useState('reports'); // 'reports' | 'audits'
  const [reportType, setReportType] = useState('verified');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [report, setReport] = useState({ title: '', columns: [], rows: [] });
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'reports') {
        const res = await axios.get('/api/reports', {
          params: {
            type: reportType,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            department: department !== 'ALL' ? department : undefined,
          },
        });
        setReport(res.data);
      } else {
        const res = await axios.get('/api/admin/audit-logs');
        setAuditLogs(res.data || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [section, reportType, startDate, endDate, department]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportServer = async (format) => {
    try {
      const res = await axios.get('/api/reports/export', {
        params: {
          type: reportType,
          format,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          department: department !== 'ALL' ? department : undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Fee_${reportType}_report.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(`Exported ${format.toUpperCase()} report.`);
    } catch {
      toast.error('Export failed');
    }
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: report.columns.length > 6 ? 'landscape' : 'portrait' });
    doc.setFontSize(16);
    doc.text('Fee Management Portal', 14, 16);
    doc.setFontSize(12);
    doc.text(report.title || 'Fee Report', 14, 24);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 14, 30);

    autoTable(doc, {
      startY: 36,
      head: [report.columns],
      body: report.rows.map((r) => report.columns.map((c) => r[c] ?? '')),
      theme: 'grid',
      headStyles: { fillColor: [88, 28, 135] },
      styles: { fontSize: 8.5 },
    });

    doc.save(`Fee_${reportType}_report.pdf`);
    toast.success('Exported PDF report.');
  };

  return (
    <PortalLayout title="Reports, Analytics & Audit Logs">
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSection('reports')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border ${
              section === 'reports'
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white border-transparent'
                : 'bg-gray-900/70 text-gray-400 border-gray-800'
            }`}
          >
            <BarChart3 size={16} /> Financial Reports
          </button>
          <button
            onClick={() => setSection('audits')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border ${
              section === 'audits'
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white border-transparent'
                : 'bg-gray-900/70 text-gray-400 border-gray-800'
            }`}
          >
            <Shield size={16} /> System Audit Logs
          </button>
        </div>

        {section === 'reports' ? (
          <>
            <div className="glass-card rounded-2xl p-5 border border-gray-800/80 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  {REPORT_TYPES.map((rt) => (
                    <option key={rt.id} value={rt.id}>{rt.label}</option>
                  ))}
                </select>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  <option value="ALL">All Departments</option>
                  {['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS', 'CSBS'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-800">
                <h3 className="font-bold text-white">{report.title}</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleExportPDF}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold"
                  >
                    <FileText size={14} /> Export PDF
                  </button>
                  <button
                    onClick={() => handleExportServer('csv')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-semibold"
                  >
                    <Download size={14} /> Export CSV
                  </button>
                  <button
                    onClick={() => handleExportServer('xlsx')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold"
                  >
                    <FileSpreadsheet size={14} /> Export Excel
                  </button>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
              {loading ? (
                <div className="p-10 text-center text-gray-400">Generating report...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                      <tr>
                        {report.columns.map((c) => (
                          <th key={c} className="p-4 whitespace-nowrap">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/60 text-sm">
                      {report.rows.map((row, i) => (
                        <tr key={i} className="hover:bg-white/5 transition-colors">
                          {report.columns.map((c) => (
                            <td key={c} className="p-4 whitespace-nowrap">
                              {typeof row[c] === 'number' && !c.includes('Transactions') && !c.includes('Students') && !c.includes('Records')
                                ? `₹${row[c].toLocaleString('en-IN')}`
                                : row[c]}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {report.rows.length === 0 && (
                        <tr>
                          <td colSpan={report.columns.length || 1} className="p-10 text-center text-gray-500">
                            No database records found for this report.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="glass-card rounded-2xl border border-gray-800/80 overflow-hidden">
            <div className="p-5 border-b border-gray-800 font-bold">
              Recent Security & Verification Audit Logs ({auditLogs.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-900/60 border-b border-gray-800 text-xs uppercase text-gray-400">
                  <tr>
                    <th className="p-4">Timestamp</th>
                    <th className="p-4">Actor</th>
                    <th className="p-4">Action</th>
                    <th className="p-4">Entity</th>
                    <th className="p-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 text-xs">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-white/5">
                      <td className="p-4 whitespace-nowrap text-gray-400">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-white">{log.actorName}</span>{' '}
                        <span className="text-purple-300">({log.actorRole})</span>
                      </td>
                      <td className="p-4 font-mono text-amber-300">{log.action}</td>
                      <td className="p-4 text-gray-300">{log.entityType}</td>
                      <td className="p-4 font-mono text-gray-400 max-w-md truncate">
                        {JSON.stringify(log.details)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
