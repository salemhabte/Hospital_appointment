import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getDoctorAppointments,
  getDoctorDashboardStats,
  getDoctorNotifications,
  getDoctorProfile,
  updateAppointmentStatus,
  updateDoctorProfile,
} from "../api/doctorApi";

const STATUS_TO_STYLE = {
  completed: "completed",
  accepted: "confirmed",
  confirmed: "confirmed",
  arrived: "completed",
  rejected: "booked",
  cancelled: "booked",
  pending: "booked",
  booked: "booked",
};

const FILTERS = ["today", "upcoming"];
const getItemId = (item) => item?._id || item?.id;
const getPatientName = (item) =>
  item?.patientId?.name || item?.patient?.name || item?.patient || item?.patientName || "-";
const getPatientEmail = (item) =>
  item?.patientId?.email || item?.patient?.email || item?.email || "-";
const unwrap = (value) => value?.data || value;
const toArray = (value) => (Array.isArray(value) ? value : []);

function DoctorDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAppointmentsPage = location.pathname === "/doctor/appointments";
  const isProfilePage = location.pathname === "/doctor/profile";
  const isOverviewPage = !isAppointmentsPage && !isProfilePage;
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("upcoming");
  const [currentPage, setCurrentPage] = useState(1);
  const [appointments, setAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [dashboardStats, setDashboardStats] = useState({
    totalAppointments: 0,
    upcomingAppointmentsCount: 0,
    recentAppointments: [],
  });
  const [dataError, setDataError] = useState("");
  const [profileForm, setProfileForm] = useState({
    name: "",
    specialty: "",
    contactNumber: "",
    availability: [],
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [formError, setFormError] = useState("");

  const onLogout = () => {
    logout();
    navigate("/login");
  };

  const recentAppointments = useMemo(
    () => dashboardStats.recentAppointments || [],
    [dashboardStats.recentAppointments]
  );
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(appointments.length / pageSize));
  const paginatedAppointments = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return appointments.slice(start, start + pageSize);
  }, [appointments, currentPage]);

  const loadDoctorData = async (selectedFilter) => {
    setDataError("");
    setIsLoading(true);
    try {
      const [stats, appointmentData, alertData, profile] = await Promise.all([
        getDoctorDashboardStats(),
        getDoctorAppointments(selectedFilter),
        getDoctorNotifications(),
        getDoctorProfile(),
      ]);
      const statsPayload = unwrap(stats);
      const appointmentsPayload = unwrap(appointmentData);
      const alertsPayload = unwrap(alertData);
      const profilePayload = unwrap(profile);

      setDashboardStats({
        totalAppointments: statsPayload?.totalAppointments ?? 0,
        upcomingAppointmentsCount: statsPayload?.upcomingAppointmentsCount ?? 0,
        recentAppointments: toArray(statsPayload?.recentAppointments),
      });
      setAppointments(
        toArray(
          appointmentsPayload?.appointments ||
            appointmentsPayload?.items ||
            appointmentsPayload
        )
      );
      setNotifications(
        toArray(alertsPayload?.notifications || alertsPayload?.items || alertsPayload)
      );
      setProfileForm({
        name: profilePayload?.name || "",
        specialty: profilePayload?.specialty || "",
        contactNumber: profilePayload?.contactNumber || "",
        availability: profilePayload?.availability || [],
      });
    } catch (error) {
      setDataError(error.message || "Failed to load doctor dashboard data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDoctorData(activeFilter);
  }, [activeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeFilter, appointments.length]);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    try {
      const payload = {
        name: profileForm.name,
        specialty: profileForm.specialty,
        contactNumber: profileForm.contactNumber,
        availability: profileForm.availability,
      };
      await updateDoctorProfile(payload);
      setMessage("Profile updated successfully.");
      setShowEditProfile(false);
    } catch (error) {
      setFormError(error.message || "Failed to update profile.");
    }
  };

  const handlePasswordSubmit = (event) => {
    event.preventDefault();

    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      setFormError("Please fill all password fields.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setFormError("New password and confirm password must match.");
      return;
    }

    setFormError(
      "Password API is not connected yet. Wire this to your auth password endpoint."
    );
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      if (!id) {
        setFormError("Appointment id is missing.");
        return;
      }
      await updateAppointmentStatus(id, {
        status,
        notes: "Please bring your previous medical reports.",
      });
      setMessage(`Appointment ${status.toLowerCase()} successfully.`);
      await loadDoctorData(activeFilter);
    } catch (error) {
      setFormError(error.message || "Failed to update appointment status.");
    }
  };

  return (
    <main className="doctor-dashboard">
      <aside className="doctor-sidebar">
        <div>
          <h2>MedAdmin</h2>
          <p>CLINICAL PORTAL</p>
        </div>
        <nav className="doctor-nav">
          <NavLink className="doctor-nav-item" end to="/doctor">
            Dashboard
          </NavLink>
          <NavLink className="doctor-nav-item" to="/doctor/appointments">
            Appointments
          </NavLink>
        </nav>
        <div className="doctor-profile-mini">
          <div className="mini-avatar" />
          <div>
            <strong>{profileForm.name || "Doctor"}</strong>
            <span>{profileForm.specialty || "Specialist"}</span>
          </div>
          <NavLink className="doctor-nav-item" to="/doctor/profile">
            Settings
          </NavLink>
          <button className="admin-logout-btn" onClick={onLogout} type="button">
            Logout
          </button>
        </div>
      </aside>

      <div className="doctor-content">
        <header className="doctor-topbar">
          <input placeholder="Search patients, records, or labs..." type="search" />
          <span>{profileForm.name || "Doctor"}</span>
        </header>

        {isProfilePage ? (
          <section className="doctor-profile-page">
            <article className="white-panel doctor-profile-card">
              <div className="doctor-profile-main">
                <div className="doctor-detail-avatar" />
                <div>
                  <h2>{profileForm.name || "Doctor Profile"}</h2>
                  <p>{profileForm.specialty || "Specialty not set"}</p>
                </div>
              </div>
              <div className="doctor-profile-actions">
                <button
                  className="btn-primary"
                  onClick={() => {
                    setShowEditProfile((prev) => !prev);
                    setShowChangePassword(false);
                    setFormError("");
                  }}
                  type="button"
                >
                  Edit Profile
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowChangePassword((prev) => !prev);
                    setShowEditProfile(false);
                    setFormError("");
                  }}
                  type="button"
                >
                  Change Password
                </button>
              </div>
            </article>

            <article className="white-panel doctor-contact-grid">
              <div>
                <h3>Contact Information</h3>
                <p>Contact Number: {profileForm.contactNumber || "-"}</p>
              </div>
              <div>
                <h3>Availability</h3>
                <p>
                  {profileForm.availability?.length
                    ? `${profileForm.availability.length} day(s) configured`
                    : "No availability set"}
                </p>
              </div>
            </article>

            {message ? <p className="success-text">{message}</p> : null}
            {formError ? <p className="error-text">{formError}</p> : null}

            {showEditProfile ? (
              <article className="white-panel">
                <h3>Edit Profile</h3>
                <form onSubmit={handleProfileSubmit}>
                  <label>
                    Full Name
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Specialty
                    <input
                      type="text"
                      value={profileForm.specialty}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, specialty: e.target.value })
                      }
                    />
                  </label>
                  <div className="two-col-fields">
                    <label>
                      Contact Number
                      <input
                        type="text"
                        value={profileForm.contactNumber}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            contactNumber: e.target.value,
                          })
                        }
                      />
                    </label>
                  </div>
                  <button className="btn-primary" type="submit">
                    Save Profile
                  </button>
                </form>
              </article>
            ) : null}

            {showChangePassword ? (
              <article className="white-panel">
                <h3>Change Password</h3>
                <form onSubmit={handlePasswordSubmit}>
                  <label>
                    Current Password
                    <input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          currentPassword: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    New Password
                    <input
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          newPassword: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Confirm New Password
                    <input
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm({
                          ...passwordForm,
                          confirmPassword: e.target.value,
                        })
                      }
                    />
                  </label>
                  <button className="btn-primary" type="submit">
                    Update Password
                  </button>
                </form>
              </article>
            ) : null}
          </section>
        ) : isOverviewPage ? (
          <>
            <article className="doctor-briefing">
              <div>
                <h3>Daily Clinical Briefing</h3>
                <p>Live dashboard data from backend API</p>
              </div>
              <div className="briefing-meta">
                <span>Filter: {activeFilter}</span>
                <span>Status: {isLoading ? "Refreshing..." : "Synced"}</span>
              </div>
            </article>

            {dataError ? <p className="error-text">{dataError}</p> : null}

            <section className="doctor-kpis">
              <article className="white-panel kpi-card">
                <small>Total Appointments Today</small>
                <strong>{dashboardStats.totalAppointments}</strong>
              </article>
              <article className="white-panel kpi-card">
                <small>Total Upcoming Appointments</small>
                <strong>{dashboardStats.upcomingAppointmentsCount}</strong>
              </article>
              <article className="white-panel kpi-card">
                <small>Recent Appointments</small>
                <strong>{recentAppointments.length}</strong>
              </article>
            </section>

            <section className="doctor-main-grid">
              <article className="white-panel">
                <div className="doctor-panel-head">
                  <h3>Recent Appointments</h3>
                  <button type="button">View all schedule</button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Patient</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAppointments.map((item) => (
                      <tr key={getItemId(item) || `${item.date}-${item.time}`}>
                        <td>{item.date || "-"}</td>
                        <td>{getPatientName(item)}</td>
                        <td>{getPatientEmail(item)}</td>
                        <td>
                          <span
                            className={`status-pill ${STATUS_TO_STYLE[String(item.status || "").toLowerCase()] || "booked"}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <button className="action-outline" type="button">
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!recentAppointments.length ? (
                      <tr>
                        <td colSpan="5">No recent appointments found.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </article>

              <div className="doctor-side-stack">
                <article className="white-panel">
                  <h3>System Alerts</h3>
                  {notifications.slice(0, 3).map((item, index) => (
                    <div className={index === 0 ? "lab-alert" : "lab-item"} key={item.id || index}>
                      <strong>{item.title || "Notification"}</strong>
                      <p>{item.message || item.text || "No details provided."}</p>
                    </div>
                  ))}
                  {!notifications.length ? (
                    <p className="subtle-text">No alerts available.</p>
                  ) : null}
                </article>

                <article className="doctor-research-card">
                  <h3>New Research Protocol</h3>
                  <p>Department update for Q4 surgery guidelines.</p>
                </article>
              </div>
            </section>
          </>
        ) : (
          <section className="doctor-appointments-page">
            <h1>Appointments Schedule</h1>
            <p>Manage and track your upcoming patient consultations.</p>

            <div className="doctor-appt-kpis">
              <article className="white-panel appt-stat-card">
                <small>Total Today</small>
                <strong>{dashboardStats.totalAppointments}</strong>
                <span>From doctor dashboard API</span>
              </article>
              <article className="white-panel appt-stat-card">
                <small>Upcoming</small>
                <strong>{dashboardStats.upcomingAppointmentsCount}</strong>
              </article>
              <article className="white-panel appt-stat-card">
                <small>Loaded Items</small>
                <strong>{appointments.length}</strong>
              </article>
            </div>

            <article className="white-panel doctor-appt-table-panel">
              <div className="doctor-panel-head">
                <div className="appointments-tabs">
                  {FILTERS.map((filterKey) => (
                    <button
                      className={`tab-btn ${activeFilter === filterKey ? "active" : ""}`}
                      key={filterKey}
                      onClick={() => setActiveFilter(filterKey)}
                      type="button"
                    >
                      {filterKey}
                    </button>
                  ))}
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAppointments.map((item) => (
                    <tr key={getItemId(item) || `${item.date}-${item.time}`}>
                      <td>
                        <strong>{getPatientName(item)}</strong>
                        <p className="cell-subtext">
                          ID: {item?.patientId?._id || item?.patientId || item?.patient?.id || "-"}
                        </p>
                      </td>
                      <td>{item.date || "-"}</td>
                      <td>{item.time || "-"}</td>
                      <td>{item.type || "Consultation"}</td>
                      <td>
                        <span
                          className={`status-pill ${STATUS_TO_STYLE[String(item.status || "").toLowerCase()] || "booked"}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="accept-btn"
                            onClick={() => handleStatusUpdate(getItemId(item), "Accepted")}
                            type="button"
                          >
                            Accept
                          </button>
                          <button
                            className="reject-btn"
                            onClick={() => handleStatusUpdate(getItemId(item), "Rejected")}
                            type="button"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!appointments.length ? (
                    <tr>
                      <td colSpan="6">No appointments found for this filter.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              <div className="directory-footer">
                <small>
                  Page {currentPage} of {totalPages} - {appointments.length} appointment(s)
                </small>
                <div className="pagination">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    type="button"
                  >
                    Previous
                  </button>
                  <button className="active" type="button">
                    {currentPage}
                  </button>
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    type="button"
                  >
                    Next
                  </button>
                </div>
              </div>
            </article>

            <article className="doctor-reminder-card">
              <h3>Reminder: Patient Data Policy</h3>
              <p>
                Ensure all patient information is handled according to clinic
                privacy standards. Completed appointments should have notes
                finalized within 24 hours.
              </p>
            </article>
          </section>
        )}
      </div>
    </main>
  );
}

export default DoctorDashboard;
