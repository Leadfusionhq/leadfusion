import React from "react";
import { FormikInput, FormikSelect, FormikRadio } from "@/components/form";
import { STATUS, LEAD_TYPE, EXCLUSIVITY, LANGUAGE, PAYMENT_TYPE, leadTypeLabel } from "@/constants/enums";
import { Field, ErrorMessage } from "formik";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

interface Props {
  values: any;
  setFieldValue: (field: string, value: any) => void;
  isEditMode?: boolean;
  isAdmin?: boolean;
}

const CampaignBasicInfo: React.FC<Props> = ({ values, setFieldValue, isEditMode = false, isAdmin = false }) => {
  const accountCompany = useSelector((s: RootState) => (s.auth.user as { companyName?: string } | null)?.companyName) || "";
  const pickMode = (mode: "generic" | "custom") => {
    setFieldValue("texting_company_mode", mode);
    // Custom starts from the account's company name when the admin isn't filling it in for someone else
    if (mode === "custom" && !values.texting_company_name && !isAdmin && accountCompany) setFieldValue("texting_company_name", accountCompany);
  };
  return (
    <div className="space-y-5 sm:space-y-6">
      <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Basic Information</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 md:gap-6">
        <FormikInput name="name" placeholder="Campaign Name" label="Campaign Name *" />

        <FormikSelect
          name="status"
          label="Status *"
          options={Object.entries(STATUS).map(([key, value]) => ({
            value,
            label: key.replace("_", " "),
          }))}
        />

        <FormikSelect
          name="lead_type"
          label="Product *"
          options={Object.values(LEAD_TYPE).map((value) => ({
            value,
            label: leadTypeLabel(value),
          }))}

        />

        <FormikSelect
          name="exclusivity"
          label="Exclusivity *"
          options={Object.entries(EXCLUSIVITY).map(([key, value]) => ({
            value,
            label: key.replace("_", " "),
          }))}
        />

        {(isAdmin || isEditMode) && (
          <FormikInput
            name="bid_price"
            type="number"
            min="0"
            label="Bid Price *"
            placeholder="0"
            disabled={isEditMode && !isAdmin}
          />
        )}

        <FormikSelect
          name="language"
          label="Language *"
          options={Object.entries(LANGUAGE).map(([key, value]) => ({
            value,
            label: key.replace("_", " "),
          }))}
        />

        {/* Payment Type Radio Buttons */}
        {/* Payment Type Radio Buttons */}
        <div className="col-span-1 sm:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">Payment Type *</label>
          <div className="flex flex-wrap gap-4 sm:gap-6">
            {Object.entries(PAYMENT_TYPE).map(([key, value]) => (
              <FormikRadio
                key={value}
                name="payment_type"
                label={key.replace(/_/g, " ")}
                value={value}
              />

            ))}
          </div>
          <ErrorMessage name="payment_type" component="div" className="text-red-500 text-xs mt-1" />
        </div>


        {/* Company name in texts to homeowners - per campaign, so one account can text for different companies by region (Dec 24 2026) */}
        <div className="col-span-1 sm:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">Company name in texts to homeowners *</label>
          <div className="flex flex-col sm:flex-row gap-3">
            {([
              ["generic", "Generic", "We use a neutral company name. Your company is not named."],
              ["custom", "Custom", "We use the company name you enter below. Nothing else (no website, phone, address or license)."],
            ] as const).map(([val, title, sub]) => (
              <label
                key={val}
                className={`flex-1 flex items-start gap-2 px-4 py-3 border rounded-lg text-sm cursor-pointer ${values.texting_company_mode === val ? "border-[#306A64] bg-[#306A64]/5" : "border-gray-200"}`}
              >
                <input type="radio" name="texting_company_mode" value={val} checked={values.texting_company_mode === val} onChange={() => pickMode(val)} className="mt-1" />
                <span>
                  <span className="font-semibold text-gray-900">{title}</span>
                  <span className="block text-xs text-gray-500">{sub}</span>
                </span>
              </label>
            ))}
          </div>
          <ErrorMessage name="texting_company_mode" component="div" className="text-red-500 text-xs mt-1" />
          {values.texting_company_mode === "custom" && (
            <div className="mt-3 sm:max-w-md">
              <FormikInput name="texting_company_name" label="Company name for this campaign *" placeholder="e.g. ABC Solar" />
              <p className="text-xs text-gray-500 mt-1">Can be different on each campaign, for example a different company in each region.</p>
            </div>
          )}
        </div>

        {values.exclusivity === "WARM_TRANSFER" && (
          <FormikInput name="poc_phone" label="POC Phone *" placeholder="123-456-7890" />
        )}

        {values.exclusivity === "APPOINTMENT" && (
          <>
            <div className="col-span-1 sm:col-span-2">
              <h4 className="text-base sm:text-lg font-medium mb-2 sm:mb-4">Your Company Contact Info for Homeowners</h4>
            </div>
            <FormikInput
              name="company_contact_phone"
              placeholder="123-456-7890"
              label="Company Contact Phone *"
            />
            <FormikInput
              name="company_contact_email"
              placeholder="contact@company.com"
              label="Company Contact Email *"
              type="email"
            />
          </>
        )}
      </div>
    </div>
  );
};

export default CampaignBasicInfo;
