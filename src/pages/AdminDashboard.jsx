import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  createDoctor,
  deleteDoctor,
  getAdminDashboardOverview,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
} from "../api/adminApi";

const EMPTY_FORM = {
  id: "",
  name: "",
  email: "",
  password: "",
  specialty: "",
  contactNumber: "",
  availability: [],
};

const getDoctorId = (doctor) => doctor?._id || doctor?.id || null;
const toArray = (value) => (Array.isArray(value) ? value : []);
const unwrap = (value) => value?.data || value;

function AdminDashboard() {
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isDoctorsPage = location.pathname === "/admin/doctors";
  const isAddDoctorPage = location.pathname === "/admin/doctors/new";
  const isOverviewPage = !isDoctorsPage && !isAddDoctorPage;

  const [overview, setOverview] = useState({
    totalDoctors: 0,
    totalPatients: 0,
    totalAppointments: 0,
    recentDoctors: [],
  });
  const [doctors, setDoctors] = useState([]);
  const [doctorForm, setDoctorForm] = useState(EMPTY_FORM);
  const [editingDoctorId, setEditingDoctorId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const onLogout = () => {
    logout();
    navigate("/login");
  };

  const totalDoctorsCount = useMemo(
    () => overview.totalDoctors || doctors.length,
    [doctors.length, overview.totalDoctors]
  );

  const loadAdminData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [overviewRes, doctorsRes] = await Promise.all([
        getAdminDashboardOverview(),
        getAllDoctors(),
      ]);
      const overviewPayload = unwrap(overviewRes);
      const doctorsPayload = unwrap(doctorsRes);

      setOverview({
        totalDoctors: overviewPayload?.totalDoctors ?? 0,
        totalPatients: overviewPayload?.totalPatients ?? 0,
        totalAppointments: overviewPayload?.totalAppointments ?? 0,
        recentDoctors: toArray(
          overviewPayload?.recentDoctors || overviewPayload?.doctors
        ),
      });
      setDoctors(
        toArray(doctorsPayload?.doctors || doctorsPayload?.items || doctorsPayload)
      );
    } catch (loadError) {
      setError(loadError.message || "Failed to load admin dashboard data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateOrUpdateDoctor = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const payload = {
        name: doctorForm.name,
        email: doctorForm.email,
        password: doctorForm.password,
        specialty: doctorForm.specialty,
        contactNumber: doctorForm.contactNumber,
        availability: doctorForm.availability,
      };

      if (editingDoctorId) {
        await updateDoctor(editingDoctorId, {
          name: payload.name,
          email: payload.email,
          specialty: payload.specialty,
          contactNumber: payload.contactNumber,
          availability: payload.availability,
        });
        setMessage("Doctor updated successfully.");
      } else {
        await createDoctor(payload);
        setMessage("Doctor created successfully.");
      }

      setDoctorForm(EMPTY_FORM);
      setEditingDoctorId(null);
      await loadAdminData();
      navigate("/admin/doctors");
    } catch (submitError) {
      setError(submitError.message || "Failed to save doctor.");
    }
  };

  const handleEditDoctor = async (doctorId) => {
    if (!doctorId) {
      setError("Doctor id is missing. Please refresh and try again.");
      return;
    }

    setError("");
    setMessage("");
    try {
      const details = await getDoctorById(doctorId);
      const detailsPayload = unwrap(details);
      const doctor = detailsPayload?.doctor || detailsPayload;
      const resolvedDoctorId = getDoctorId(doctor) || doctorId;
      setDoctorForm({
        id: resolvedDoctorId || "",
        name: doctor.name || "",
        email: doctor.email || "",
        password: "",
        specialty: doctor.specialty || "",
        contactNumber: doctor.contactNumber || "",
        availability: doctor.availability || [],
      });
      setEditingDoctorId(resolvedDoctorId);
      navigate("/admin/doctors/new");
    } catch (editError) {
      setError(editError.message || "Failed to load doctor details.");
    }
  };

  const handleDeleteDoctor = async (doctorId) => {
    if (!doctorId) {
      setError("Doctor id is missing. Please refresh and try again.");
      return;
    }

    setError("");
    setMessage("");
    try {
      await deleteDoctor(doctorId);
      setMessage("Doctor deleted successfully.");
      await loadAdminData();
    } catch (deleteError) {
      setError(deleteError.message || "Failed to delete doctor.");
    }
  };

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <div>
          <h2>MedAdmin</h2>
          <p>CLINICAL EXCELLENCE</p>
        </div>
        <small>Main Menu</small>
        <nav className="admin-nav">
          <NavLink className="admin-nav-item" end to="/admin">
            Dashboard
          </NavLink>
          <NavLink className="admin-nav-item" to="/admin/doctors">
            Doctors
          </NavLink>
        </nav>
        <div className="admin-profile-mini">
          <div className="mini-avatar" />
          <div>
            <strong>Hospital Admin</strong>
            <span>System Administrator</span>
          </div>
          <button className="admin-logout-btn" onClick={onLogout} type="button">
            Logout
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-topbar">
          <input placeholder="Search doctors..." type="search" />
          <span>Hospital Management</span>
        </header>

        <section className="admin-welcome">
          <h1>
            {isAddDoctorPage
              ? editingDoctorId
                ? "Edit Doctor"
                : "Register Practitioner"
              : isDoctorsPage
                ? "Doctors Management"
                : "Admin Dashboard"}
          </h1>
          <p>Admin endpoints are now connected to live API calls.</p>
        </section>

        {error ? <p className="error-text">{error}</p> : null}
        {message ? <p className="success-text">{message}</p> : null}
        {isLoading ? <p className="subtle-text">Loading admin data...</p> : null}

        {isOverviewPage ? (
          <>
            <section className="doctor-kpis">
              <article className="white-panel kpi-card">
                <small>Total Doctors</small>
                <strong>{totalDoctorsCount}</strong>
              </article>
              <article className="white-panel kpi-card">
                <small>Total Patients</small>
                <strong>{overview.totalPatients || 0}</strong>
              </article>
              <article className="white-panel kpi-card">
                <small>Total Appointments</small>
                <strong>{overview.totalAppointments || 0}</strong>
              </article>
            </section>

            <article className="white-panel admin-table-panel">
              <div className="admin-table-head">
                <h2>Recent Doctor Registrations</h2>
                <Link className="btn-primary" to="/admin/doctors">
                  Manage Doctors
                </Link>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Doctor Name</th>
                    <th>Specialization</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.recentDoctors.map((doctor) => (
                    <tr key={getDoctorId(doctor) || doctor.email}>
                      <td>{doctor.name || "-"}</td>
                      <td>{doctor.specialty || "-"}</td>
                      <td>{doctor.email || "-"}</td>
                    </tr>
                  ))}
                  {!overview.recentDoctors.length ? (
                    <tr>
                      <td colSpan="3">No recent doctors found.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </article>
          </>
        ) : null}

        {isDoctorsPage ? (
          <section className="admin-doctors-page">
            <article className="white-panel admin-directory-panel">
              <div className="admin-table-head">
                <h2>Doctor Directory</h2>
                <div className="admin-directory-actions">
                  <Link className="btn-primary" to="/admin/doctors/new">
                    + Add New Doctor
                  </Link>
                </div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Specialty</th>
                    <th>Email</th>
                    <th>Contact</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map((doctor) => (
                    <tr key={getDoctorId(doctor) || doctor.email}>
                      <td>{doctor.name || "-"}</td>
                      <td>{doctor.specialty || "-"}</td>
                      <td>{doctor.email || "-"}</td>
                      <td>{doctor.contactNumber || "-"}</td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="action-outline"
                            onClick={() => handleEditDoctor(getDoctorId(doctor))}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="action-danger"
                            onClick={() => handleDeleteDoctor(getDoctorId(doctor))}
                            type="button"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!doctors.length ? (
                    <tr>
                      <td colSpan="5">No doctors found.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </article>
          </section>
        ) : null}

        {isAddDoctorPage ? (
          <section className="admin-add-doctor-page">
            <article className="white-panel add-doctor-form-card">
              <form onSubmit={handleCreateOrUpdateDoctor}>
                <div className="form-block">
                  <h3>Doctor Information</h3>
                  <label>
                    Full Name
                    <input
                      onChange={(event) =>
                        setDoctorForm((prev) => ({ ...prev, name: event.target.value }))
                      }
                      required
                      type="text"
                      value={doctorForm.name}
                    />
                  </label>
                  <div className="two-col-fields">
                    <label>
                      Professional Email
                      <input
                        onChange={(event) =>
                          setDoctorForm((prev) => ({ ...prev, email: event.target.value }))
                        }
                        required
                        type="email"
                        value={doctorForm.email}
                      />
                    </label>
                    <label>
                      Contact Number
                      <input
                        onChange={(event) =>
                          setDoctorForm((prev) => ({
                            ...prev,
                            contactNumber: event.target.value,
                          }))
                        }
                        required
                        type="text"
                        value={doctorForm.contactNumber}
                      />
                    </label>
                  </div>
                </div>

                <div className="form-block">
                  <h3>Credentials</h3>
                  <div className="two-col-fields">
                    <label>
                      Medical Specialty
                      <input
                        onChange={(event) =>
                          setDoctorForm((prev) => ({
                            ...prev,
                            specialty: event.target.value,
                          }))
                        }
                        required
                        type="text"
                        value={doctorForm.specialty}
                      />
                    </label>
                    <label>
                      Password {editingDoctorId ? "(optional for update)" : ""}
                      <input
                        onChange={(event) =>
                          setDoctorForm((prev) => ({ ...prev, password: event.target.value }))
                        }
                        required={!editingDoctorId}
                        type="password"
                        value={doctorForm.password}
                      />
                    </label>
                  </div>
                </div>

                <button className="btn-primary wide register-doctor-btn" type="submit">
                  {editingDoctorId ? "Update Doctor" : "Create Doctor"}
                </button>
              </form>
            </article>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default AdminDashboard;
