import { useEffect, useMemo, useState } from "react";
import {
  getDoctorAppointments,
  getDoctorDashboardStats,
  getDoctorNotifications,
  getDoctorProfile,
  updateAppointmentStatus,
  updateDoctorProfile,
} from "../../api/doctorApi";
import { resolveEntityId, toArray, unwrapApiPayload } from "../../utils/dataAdapters";

export const STATUS_TO_STYLE = {
  completed: "completed",
  accepted: "confirmed",
  confirmed: "confirmed",
  arrived: "completed",
  rejected: "booked",
  cancelled: "booked",
  pending: "booked",
  booked: "booked",
};

export const FILTERS = ["today", "upcoming"];

export const getAppointmentItemId = (item) => resolveEntityId(item);

export const getPatientName = (item) =>
  item?.patientId?.name || item?.patient?.name || item?.patient || item?.patientName || "-";

export const getPatientEmail = (item) =>
  item?.patientId?.email || item?.patient?.email || item?.email || "-";

function useDoctorPortal() {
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
      const statsPayload = unwrapApiPayload(stats);
      const appointmentsPayload = unwrapApiPayload(appointmentData);
      const alertsPayload = unwrapApiPayload(alertData);
      const profilePayload = unwrapApiPayload(profile);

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

  return {
    activeFilter,
    setActiveFilter,
    appointments,
    currentPage,
    setCurrentPage,
    dashboardStats,
    dataError,
    formError,
    setFormError,
    handlePasswordSubmit,
    handleProfileSubmit,
    handleStatusUpdate,
    isLoading,
    loadDoctorData,
    message,
    notifications,
    paginatedAppointments,
    passwordForm,
    setPasswordForm,
    profileForm,
    setProfileForm,
    recentAppointments,
    setShowChangePassword,
    setShowEditProfile,
    showChangePassword,
    showEditProfile,
    totalPages,
  };
}

export default useDoctorPortal;
