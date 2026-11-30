import React, { useState } from "react";
import api from "../services/api";
import akfitLogo from "../assets/akfit.png";

export default function Enroll() {
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    enrollment_year: "",
    message: "",
  });
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const currentYear = new Date().getFullYear();

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    if (!formData.first_name.trim()) newErrors.first_name = "Ime je obavezno";
    if (!formData.last_name.trim()) newErrors.last_name = "Prezime je obavezno";
    if (!formData.email.trim()) newErrors.email = "Email je obavezan";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
      newErrors.email = "Nevažeći email";
    if (!formData.enrollment_year)
      newErrors.enrollment_year = "Godina upisa je obavezna";
    else if (
      Number(formData.enrollment_year) < 1990 ||
      Number(formData.enrollment_year) > currentYear
    )
      newErrors.enrollment_year = `Godina mora biti između 1990 i ${currentYear}`;
    if (!formData.message.trim()) newErrors.message = "Poruka je obavezna";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validateForm()) return;
    try {
      setLoading(true);
      await api.post("/enroll", {
        ...formData,
        enrollment_year: Number(formData.enrollment_year),
      });
      setSubmitSuccess(true);
      setFormData({ first_name: "", last_name: "", email: "", enrollment_year: "", message: "" });
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Došlo je do greške pri slanju prijave. Pokušajte ponovo.";
      setSubmitError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: "" });
  };

  return (
    <div className="min-h-screen bg-[#294a70] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="flex justify-center mb-6">
          <img src={akfitLogo} alt="Alumni klub FIT" className="h-16 w-auto" />
        </div>

        <h2 className="text-2xl font-bold text-[#294a70] text-center mb-2">
          Pridružite se Alumni klubu
        </h2>
        <p className="text-gray-500 text-center text-sm mb-6">
          Popunite formular i dobićete pristupne podatke na email.
        </p>

        {submitSuccess ? (
          <div className="text-center py-8">
            <h3 className="text-xl font-bold text-[#294a70] mb-2">Prijava uspješna!</h3>
            <p className="text-gray-600">
              Nalog je kreiran. Provjerite email, poslali smo vam korisničko ime i šifru.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="first_name" className="block text-sm font-medium text-gray-700 mb-1">
                  Ime *
                </label>
                <input
                  id="first_name"
                  name="first_name"
                  type="text"
                  value={formData.first_name}
                  onChange={handleChange}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#294a70] focus:border-[#294a70] transition-all ${
                    errors.first_name ? "border-red-500" : "border-gray-300"
                  }`}
                />
                {errors.first_name && (
                  <p className="mt-1 text-xs text-red-600">{errors.first_name}</p>
                )}
              </div>
              <div>
                <label htmlFor="last_name" className="block text-sm font-medium text-gray-700 mb-1">
                  Prezime *
                </label>
                <input
                  id="last_name"
                  name="last_name"
                  type="text"
                  value={formData.last_name}
                  onChange={handleChange}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#294a70] focus:border-[#294a70] transition-all ${
                    errors.last_name ? "border-red-500" : "border-gray-300"
                  }`}
                />
                {errors.last_name && (
                  <p className="mt-1 text-xs text-red-600">{errors.last_name}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#294a70] focus:border-[#294a70] transition-all ${
                  errors.email ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="enrollment_year" className="block text-sm font-medium text-gray-700 mb-1">
                Godina upisa *
              </label>
              <input
                id="enrollment_year"
                name="enrollment_year"
                type="number"
                min="1990"
                max={currentYear}
                value={formData.enrollment_year}
                onChange={handleChange}
                placeholder={`npr. ${currentYear - 4}`}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#294a70] focus:border-[#294a70] transition-all ${
                  errors.enrollment_year ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.enrollment_year && (
                <p className="mt-1 text-sm text-red-600">{errors.enrollment_year}</p>
              )}
            </div>

            <div>
              <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
                Poruka (opciono)
              </label>
              <textarea
                id="message"
                name="message"
                rows={3}
                value={formData.message}
                onChange={handleChange}
                placeholder="Kratko se predstavite..."
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#294a70] focus:border-[#294a70] transition-all resize-vertical ${
                  errors.message ? "border-red-500" : "border-gray-300"
                }`}
              />
              {errors.message && <p className="mt-1 text-sm text-red-600">{errors.message}</p>}
            </div>

            {submitError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#ffab1f] hover:bg-[#ff9500] text-white font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {loading ? "Slanje..." : "Pošaljite prijavu"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
