import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  bookAppointment,
  cancelAppointment,
  getDoctorDetails,
  getDoctors,
  getMyAppointments,
  getPatientDashboardData,
  getPatientNotifications,
  getPatientProfile,
  markNotificationAsRead,
  rescheduleAppointment,
  updatePatientProfile,
} from "../api/patientApi";

const unwrap = (value) => value?.data || value;
const toArray = (value) => (Array.isArray(value) ? value : []);
const getDoctorId = (doctor) => doctor?._id || doctor?.id || null;
const getNotificationId = (item) => item?._id || item?.id || null;
const getAppointmentId = (item) => item?._id || item?.id || null;
const getDoctorNameFromAppointment = (item) =>
  item?.doctorId?.name || item?.doctor || item?.doctorName || "Not assigned";
const getDoctorSpecialtyFromAppointment = (item) =>
  item?.doctorId?.specialty || item?.specialty || "Specialty unavailable";
const formatDateDisplay = (value) => {
  if (!value) return "-";
  const dateObj = new Date(value);
  if (!Number.isNaN(dateObj.getTime())) {
    return dateObj.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  }
  return String(value).split("T")[0];
};
const formatTimeDisplay = (value) => {
  if (!value) return "-";
  const normalized = String(value).trim();
  if (/^\d{2}:\d{2}$/.test(normalized)) {
    const [hourRaw, minute] = normalized.split(":");
    const hourNum = Number(hourRaw);
    const period = hourNum >= 12 ? "PM" : "AM";
    const hour12 = hourNum % 12 || 12;
    return `${String(hour12).padStart(2, "0")}:${minute} ${period}`;
  }
  return normalized;
};
const formatAvailability = (availability) => {
  if (!availability) return "Availability not provided";
  if (Array.isArray(availability)) {
    if (!availability.length) return "No slots configured";
    return `${availability.length} schedule slot(s)`;
  }
  return String(availability);
};

function PatientDashboard() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { doctorId } = useParams();

  const [dashboardData, setDashboardData] = useState({
    latestAppointment: null,
    recentAppointments: [],
    topSpecialists: [],
  });
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [profile, setProfile] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [doctorFilter, setDoctorFilter] = useState("");
  const [appointmentFilter, setAppointmentFilter] = useState("upcoming");
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingForm, setBookingForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: "09:00",
  });
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleTargetId, setRescheduleTargetId] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: "10:00",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const displayName = currentUser?.name || "Patient";
  const isDashboard = location.pathname === "/patient";
  const isDoctors = location.pathname === "/patient/doctors";
  const isAppointments = location.pathname === "/patient/appointments";
  const isNewAppointment = location.pathname === "/patient/appointments/new";
  const isSettings = location.pathname === "/patient/settings";
  const isDoctorDetail = location.pathname.startsWith("/patient/doctors/");

  const records = useMemo(() => {
    if (dashboardData.recentAppointments?.length) {
      return dashboardData.recentAppointments;
    }
    return appointments;
  }, [appointments, dashboardData.recentAppointments]);
  const specialists = useMemo(
    () => dashboardData.topSpecialists || [],
    [dashboardData.topSpecialists]
  );
  const filteredDoctors = useMemo(() => {
    if (!doctorFilter) return doctors;
    const wanted = doctorFilter.toLowerCase().trim();
    return doctors.filter((doctor) => {
      const specialty = String(doctor?.specialty || "").toLowerCase().trim();

      if (!specialty) return false;
      if (specialty === wanted) return true;

      // Keep common variants aligned (e.g. cardiology vs cardio, internal vs internal medicine).
      if (wanted === "cardiology" && specialty.includes("cardio")) return true;
      if (wanted === "neurology" && specialty.includes("neuro")) return true;
      if (wanted === "pediatrics" && specialty.includes("pediatric")) return true;

      return false;
    });
  }, [doctorFilter, doctors]);
  const latestAppointment = useMemo(() => {
    if (dashboardData.latestAppointment) {
      return dashboardData.latestAppointment;
    }
    return appointments[0] || null;
  }, [appointments, dashboardData.latestAppointment]);

  const onLogout = () => {
    logout();
    navigate("/login");
  };

  const loadDashboard = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [dashboard, doctorsRes, appointmentsRes, profileRes, notificationsRes] =
        await Promise.all([
          getPatientDashboardData(),
          getDoctors(doctorFilter),
          getMyAppointments(appointmentFilter),
          getPatientProfile(),
          getPatientNotifications(),
        ]);
      const dashboardPayload = unwrap(dashboard);
      const doctorsPayload = unwrap(doctorsRes);
      const appointmentsPayload = unwrap(appointmentsRes);
      const profilePayload = unwrap(profileRes);
      const notificationsPayload = unwrap(notificationsRes);

      setDashboardData({
        latestAppointment: dashboardPayload?.latestAppointment || null,
        recentAppointments: toArray(dashboardPayload?.recentAppointments),
        topSpecialists: toArray(dashboardPayload?.topSpecialists),
      });
      setDoctors(toArray(doctorsPayload?.doctors || doctorsPayload?.items || doctorsPayload));
      setAppointments(
        toArray(
          appointmentsPayload?.appointments ||
            appointmentsPayload?.items ||
            appointmentsPayload
        )
      );
      setProfile(profilePayload || null);
      setNotifications(
        toArray(
          notificationsPayload?.notifications ||
            notificationsPayload?.items ||
            notificationsPayload
        )
      );
    } catch (loadError) {
      setError(loadError.message || "Failed to load patient dashboard data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [appointmentFilter, doctorFilter]);

  useEffect(() => {
    if (!doctorId) {
      setSelectedDoctor(doctors[0] || null);
      return;
    }

    const cached = doctors.find(
      (doctor) => String(getDoctorId(doctor)) === String(doctorId)
    );
    if (cached) {
      setSelectedDoctor(cached);
      return;
    }

    const loadDoctor = async () => {
      try {
        const doctorDetail = await getDoctorDetails(doctorId);
        const payload = unwrap(doctorDetail);
        setSelectedDoctor(payload?.doctor || payload);
      } catch {
        setSelectedDoctor(null);
      }
    };

    loadDoctor();
  }, [doctorId, doctors]);

  const handleBookAppointment = async () => {
    const selectedDoctorId = getDoctorId(selectedDoctor);
    if (!selectedDoctorId) return;

    try {
      await bookAppointment({
        doctorId: selectedDoctorId,
        date: bookingForm.date,
        time: bookingForm.time,
      });
      setMessage("Appointment booked successfully.");
      setShowBookingModal(false);
      setAppointmentFilter("upcoming");
      navigate("/patient/appointments");
    } catch (bookError) {
      setError(bookError.message || "Failed to book appointment.");
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    try {
      await cancelAppointment(appointmentId);
      setMessage("Appointment cancelled.");
      await loadDashboard();
    } catch (cancelError) {
      setError(cancelError.message || "Failed to cancel appointment.");
    }
  };

  const handleRescheduleAppointment = async (appointmentId, date, time) => {
    try {
      await rescheduleAppointment(appointmentId, {
        date,
        time,
      });
      setMessage("Appointment rescheduled.");
      setShowRescheduleModal(false);
      setRescheduleTargetId(null);
      await loadDashboard();
    } catch (rescheduleError) {
      setError(rescheduleError.message || "Failed to reschedule appointment.");
    }
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    try {
      await updatePatientProfile(profile);
      setMessage("Profile updated successfully.");
      setIsEditingProfile(false);
    } catch (profileError) {
      setError(profileError.message || "Failed to update profile.");
    }
  };

  const handleMarkRead = async (notificationId) => {
    try {
      await markNotificationAsRead(notificationId);
      setNotifications(
        (prev) => prev.filter((item) => getNotificationId(item) !== notificationId)
      );
    } catch {
      // Non-blocking by design.
    }
  };

  return (
    <main className="patient-dashboard">
      <aside className="patient-sidebar">
        <div className="sidebar-brand">
          <h2>MEDIPORTAL</h2>
          <p>PATIENT CENTER</p>
        </div>
        <nav className="patient-nav">
          <NavLink className="nav-item" end to="/patient">
            Dashboard
          </NavLink>
          <NavLink className="nav-item" to="/patient/doctors">
            Doctors
          </NavLink>
          <NavLink className="nav-item" to="/patient/appointments">
            Appointments
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <NavLink className="nav-item" to="/patient/settings">
            Settings
          </NavLink>
          <button className="nav-item" onClick={onLogout} type="button">
            Logout
          </button>
        </div>
      </aside>

      <div className="patient-content">
        <header className="patient-topbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search medical records, doctors..."
          />
          <div className="topbar-right">
            <div className="profile-chip">
              <strong>{displayName}</strong>
              <span>Patient Portal</span>
            </div>
          </div>
        </header>

        <section className="welcome-section">
          <h1>
            {isDashboard && `Welcome back, ${displayName}`}
            {isDoctors && "Find a Specialist"}
            {isDoctorDetail && "Doctor Profile"}
            {isAppointments && "Appointments"}
            {isNewAppointment && "Book Appointment"}
            {isSettings && "Settings"}
          </h1>
          <p>Patient endpoints are now connected to live API calls.</p>
        </section>

        {error ? <p className="error-text">{error}</p> : null}
        {message ? <p className="success-text">{message}</p> : null}
        {isLoading ? <p className="subtle-text">Loading patient data...</p> : null}

        {isDashboard ? (
          <>
            <section className="next-appointment">
              <h2>Next Appointment</h2>
              <div className="appointment-doctor">
                <div className="avatar-box">+</div>
                <div>
                  <h3>{getDoctorNameFromAppointment(latestAppointment)}</h3>
                  <p>{getDoctorSpecialtyFromAppointment(latestAppointment)}</p>
                </div>
              </div>
              <ul>
                <li>{formatDateDisplay(latestAppointment?.date)}</li>
                <li>{formatTimeDisplay(latestAppointment?.time)}</li>
                <li>{latestAppointment?.location || "Clinic location will be shared soon"}</li>
              </ul>
            </section>

            <section className="dashboard-grid">
              <article className="white-panel">
                <div className="panel-head">
                  <h2>Recent Appointments</h2>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Doctor Name</th>
                      <th>Specialty</th>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id}>
                        <td>{getDoctorNameFromAppointment(record)}</td>
                        <td>{getDoctorSpecialtyFromAppointment(record)}</td>
                        <td>{formatDateDisplay(record.date)}</td>
                        <td>
                          <strong>{formatTimeDisplay(record.time)}</strong>
                        </td>
                        <td className="action-link">{record.status || "-"}</td>
                      </tr>
                    ))}
                    {!records.length ? (
                      <tr>
                        <td colSpan="5">No recent appointments available.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </article>

              <article className="white-panel specialists-panel">
                <div className="panel-head">
                  <h2>Top Specialists</h2>
                </div>
                <div className="specialists-list">
                  {specialists.map((specialist) => (
                    <div className="specialist-item" key={specialist.id}>
                      <div className="specialist-avatar" />
                      <div>
                        <h3>{specialist.name || "Doctor"}</h3>
                        <p>{specialist.field || specialist.specialty || "-"}</p>
                      </div>
                      <span>{specialist.rating || "-"}</span>
                    </div>
                  ))}
                  {!specialists.length ? <p className="subtle-text">No specialists yet.</p> : null}
                </div>
              </article>
            </section>
          </>
        ) : null}

        {isDoctors ? (
          <section className="doctors-page-content">
            <article className="white-panel doctor-search-panel">
              <div className="doctor-filters">
                <label>
                  Specialty
                  <select
                    defaultValue=""
                    onChange={(event) => setDoctorFilter(event.target.value)}
                  >
                    <option value="">All Specialties</option>
                    <option value="cardiology">Cardiology</option>
                    <option value="neurology">Neurology</option>
                    <option value="pediatrics">Pediatrics</option>
                  </select>
                </label>
              </div>
            </article>
            <div className="doctor-card-grid">
              {filteredDoctors.map((doctor) => (
                <article
                  className="white-panel doctor-card"
                  key={getDoctorId(doctor) || doctor.email}
                >
                  <div className="doctor-top">
                    <div className="doctor-avatar" />
                    <div>
                      <h3>{doctor.name}</h3>
                      <p className="doctor-specialty">{doctor.specialty || "Specialist"}</p>
                      <p>{doctor.contactNumber || doctor.role || "-"}</p>
                    </div>
                  </div>
                  <p className="doctor-availability">
                    {formatAvailability(doctor.availability)}
                  </p>
                  <Link
                    className="btn-primary wide"
                    to={`/patient/doctors/${getDoctorId(doctor)}`}
                  >
                    View Profile
                  </Link>
                </article>
              ))}
              {!filteredDoctors.length ? (
                <article className="white-panel doctor-card">
                  <h3>No doctors found</h3>
                  <p className="subtle-text">
                    No doctors match the selected specialty filter.
                  </p>
                </article>
              ) : null}
            </div>
          </section>
        ) : null}

        {isDoctorDetail ? (
          <section className="doctor-detail-page">
            <article className="white-panel doctor-detail-header">
              <div className="doctor-detail-main">
                <div className="doctor-detail-avatar" />
                <div>
                  <h2>{selectedDoctor?.name || "Doctor"}</h2>
                  <p>{selectedDoctor?.specialty || "Specialty unavailable"}</p>
                </div>
              </div>
              <button
                className="btn-primary"
                onClick={() => setShowBookingModal(true)}
                type="button"
              >
                Book Appointment
              </button>
              <div className="doctor-meta-row">
                <span>Name: {selectedDoctor?.name || "-"}</span>
                <span>Email: {selectedDoctor?.email || "-"}</span>
                <span>Contact: {selectedDoctor?.contactNumber || "-"}</span>
                <span>Specialty: {selectedDoctor?.specialty || "-"}</span>
                <span>Rating: {selectedDoctor?.rating ?? 0}</span>
              </div>
            </article>
            {showBookingModal ? (
              <article className="white-panel" style={{ marginTop: "0.9rem" }}>
                <h3>Book Appointment</h3>
                <p className="subtle-text">
                  {selectedDoctor?.name || "Selected doctor"} -{" "}
                  {selectedDoctor?.specialty || "Specialty"}
                </p>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    handleBookAppointment();
                  }}
                >
                  <label>
                    Date
                    <input
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(event) =>
                        setBookingForm((prev) => ({ ...prev, date: event.target.value }))
                      }
                      required
                      type="date"
                      value={bookingForm.date}
                    />
                  </label>
                  <label>
                    Time
                    <input
                      onChange={(event) =>
                        setBookingForm((prev) => ({ ...prev, time: event.target.value }))
                      }
                      required
                      type="time"
                      value={bookingForm.time}
                    />
                  </label>
                  <div className="button-row">
                    <button
                      className="btn-secondary"
                      onClick={() => setShowBookingModal(false)}
                      type="button"
                    >
                      Cancel
                    </button>
                    <button className="btn-primary" type="submit">
                      Confirm Booking
                    </button>
                  </div>
                </form>
              </article>
            ) : null}
          </section>
        ) : null}

        {isAppointments ? (
          <section className="appointments-page-content">
            <div className="appointments-head-row">
              <div className="appointments-tabs">
                <button className="tab-btn" onClick={() => setAppointmentFilter("upcoming")} type="button">
                  Upcoming
                </button>
                <button className="tab-btn" onClick={() => setAppointmentFilter("past")} type="button">
                  Past
                </button>
                <button className="tab-btn" onClick={() => setAppointmentFilter("today")} type="button">
                  Today
                </button>
                <button className="tab-btn" onClick={() => setAppointmentFilter("week")} type="button">
                  Week
                </button>
              </div>
              <Link className="btn-primary" to="/patient/appointments/new">
                + New Appointment
              </Link>
            </div>

            <article className="white-panel appointments-table-panel">
              <table>
                <thead>
                  <tr>
                    <th>Doctor Name</th>
                    <th>Specialty</th>
                    <th>Date &amp; Time</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((item) => (
                    <tr key={getAppointmentId(item) || `${item.date}-${item.time}`}>
                      <td>
                        <strong>
                          {item.doctorId?.name || item.doctor || item.doctorName || "-"}
                        </strong>
                      </td>
                      <td>
                        <p className="cell-subtext">
                          {item.doctorId?.specialty || item.specialty || "-"}
                        </p>
                      </td>
                      <td>
                        <strong>{formatDateDisplay(item.date)}</strong>
                        <p className="cell-subtext">
                          <strong>{formatTimeDisplay(item.time)}</strong>
                        </p>
                      </td>
                      <td>
                        <span className={`status-pill ${String(item.status || "").toLowerCase()}`}>
                          {item.status || "Unknown"}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="action-outline"
                            onClick={() => {
                              const appointmentId = getAppointmentId(item);
                              if (!appointmentId) return;
                              setRescheduleTargetId(appointmentId);
                              setRescheduleForm({
                                date: item.date || new Date().toISOString().slice(0, 10),
                                time: item.time || "10:00",
                              });
                              setShowRescheduleModal(true);
                            }}
                            type="button"
                          >
                            Reschedule
                          </button>
                          <button
                            className="action-danger"
                            onClick={() => handleCancelAppointment(getAppointmentId(item))}
                            type="button"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!appointments.length ? (
                    <tr>
                      <td colSpan="5">No appointments for this filter.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </article>
            {showRescheduleModal ? (
              <div className="modal-overlay" role="dialog" aria-modal="true">
                <article className="modal-card">
                  <h3>Reschedule Appointment</h3>
                  <p className="subtle-text">Choose a new date and time.</p>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleRescheduleAppointment(
                        rescheduleTargetId,
                        rescheduleForm.date,
                        rescheduleForm.time
                      );
                    }}
                  >
                    <label>
                      New Date
                      <input
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(event) =>
                          setRescheduleForm((prev) => ({
                            ...prev,
                            date: event.target.value,
                          }))
                        }
                        required
                        type="date"
                        value={rescheduleForm.date}
                      />
                    </label>
                    <label>
                      New Time
                      <input
                        onChange={(event) =>
                          setRescheduleForm((prev) => ({
                            ...prev,
                            time: event.target.value,
                          }))
                        }
                        required
                        type="time"
                        value={rescheduleForm.time}
                      />
                    </label>
                    <div className="button-row">
                      <button
                        className="btn-secondary"
                        onClick={() => {
                          setShowRescheduleModal(false);
                          setRescheduleTargetId(null);
                        }}
                        type="button"
                      >
                        Cancel
                      </button>
                      <button className="btn-primary" type="submit">
                        Save Changes
                      </button>
                    </div>
                  </form>
                </article>
              </div>
            ) : null}
          </section>
        ) : null}

        {isNewAppointment ? (
          <section className="book-page-content">
            <article className="white-panel">
              <h3>Quick Book</h3>
              <p>Select a doctor from Doctors page, then use book action from profile.</p>
              <Link className="btn-primary" to="/patient/doctors">
                Browse Doctors
              </Link>
            </article>
          </section>
        ) : null}

        {isSettings ? (
          <section className="settings-page-content">
            <article className="white-panel settings-section">
              <div className="settings-head">
                <h3>Profile</h3>
                {!isEditingProfile ? (
                  <button onClick={() => setIsEditingProfile(true)} type="button">
                    Edit Profile
                  </button>
                ) : (
                  <button onClick={handleSaveProfile} type="button">
                    Save
                  </button>
                )}
              </div>
              <div className="settings-grid">
                <div>
                  <small>Full Name</small>
                  {isEditingProfile ? (
                    <input
                      onChange={(event) =>
                        setProfile((prev) => ({ ...prev, name: event.target.value }))
                      }
                      type="text"
                      value={profile?.name || ""}
                    />
                  ) : (
                    <p>{profile?.name || "N/A"}</p>
                  )}
                </div>
                <div>
                  <small>Email</small>
                  {isEditingProfile ? (
                    <input
                      onChange={(event) =>
                        setProfile((prev) => ({ ...prev, email: event.target.value }))
                      }
                      type="email"
                      value={profile?.email || ""}
                    />
                  ) : (
                    <p>{profile?.email || "N/A"}</p>
                  )}
                </div>
                <div>
                  <small>Age</small>
                  {isEditingProfile ? (
                    <input
                      min="0"
                      onChange={(event) =>
                        setProfile((prev) => ({ ...prev, age: Number(event.target.value) }))
                      }
                      type="number"
                      value={profile?.age || ""}
                    />
                  ) : (
                    <p>{profile?.age || "N/A"}</p>
                  )}
                </div>
                <div>
                  <small>Gender</small>
                  {isEditingProfile ? (
                    <input
                      onChange={(event) =>
                        setProfile((prev) => ({ ...prev, gender: event.target.value }))
                      }
                      type="text"
                      value={profile?.gender || ""}
                    />
                  ) : (
                    <p>{profile?.gender || "N/A"}</p>
                  )}
                </div>
                <div>
                  <small>Address</small>
                  {isEditingProfile ? (
                    <input
                      onChange={(event) =>
                        setProfile((prev) => ({ ...prev, address: event.target.value }))
                      }
                      type="text"
                      value={profile?.address || ""}
                    />
                  ) : (
                    <p>{profile?.address || "N/A"}</p>
                  )}
                </div>
                <div>
                  <small>Phone Number</small>
                  {isEditingProfile ? (
                    <input
                      onChange={(event) =>
                        setProfile((prev) => ({
                          ...prev,
                          contactNumber: event.target.value,
                        }))
                      }
                      type="text"
                      value={profile?.contactNumber || ""}
                    />
                  ) : (
                    <p>{profile?.contactNumber || "N/A"}</p>
                  )}
                </div>
              </div>
              {isEditingProfile ? (
                <div className="button-row" style={{ padding: "0 0.9rem 0.9rem" }}>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setIsEditingProfile(false);
                      loadDashboard();
                    }}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              ) : null}
            </article>

            <article className="white-panel settings-section">
              <div className="settings-head">
                <h3>Notifications</h3>
              </div>
              <div className="settings-grid">
                {notifications.map((notification) => (
                  <div key={getNotificationId(notification) || notification.title}>
                    <small>{notification.title || "Notification"}</small>
                    <p>{notification.message || notification.text || "No details provided."}</p>
                    {getNotificationId(notification) ? (
                      <button
                        className="btn-secondary"
                        onClick={() => handleMarkRead(getNotificationId(notification))}
                        type="button"
                      >
                        Mark as Read
                      </button>
                    ) : null}
                  </div>
                ))}
                {!notifications.length ? <p className="subtle-text">No notifications.</p> : null}
              </div>
            </article>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default PatientDashboard;
