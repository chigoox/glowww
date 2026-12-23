import { asQuestion } from '@/lib/formEditing';

// What every new question on a form is saved with.
export const NEW_QUESTION = {
  // Input properties
  inputType: "text",
  placeholder: '',
  inputValue: '',
  required: false,
  disabled: false,
  readOnly: false,
  // Custom options for select, radio, etc.
  customOptions: [
    { label: 'Option 1', value: 'option1' },
    { label: 'Option 2', value: 'option2' },
    { label: 'Option 3', value: 'option3' }
  ],
  // Tree data for TreeSelect
  treeData: [
    {
      title: 'Node1',
      value: 'node1',
      children: [
        { title: 'Child Node1', value: 'child1' },
        { title: 'Child Node2', value: 'child2' }
      ]
    },
    { title: 'Node2', value: 'node2' }
  ],
  // Cascader options
  cascaderOptions: [
    {
      value: 'category1',
      label: 'Category 1',
      children: [
        { value: 'subcategory1', label: 'Subcategory 1' },
        { value: 'subcategory2', label: 'Subcategory 2' }
      ]
    },
    { value: 'category2', label: 'Category 2' }
  ],
  // Transfer data
  transferData: [
    { key: 'item1', title: 'Item 1' },
    { key: 'item2', title: 'Item 2' },
    { key: 'item3', title: 'Item 3' }
  ],
  // Range settings
  rangeMin: 0,
  rangeMax: 100,
  rangeStep: 1,
  // Label properties
  labelText: "New question",
  showLabel: true,
  // Layout properties
  width: "100%",
  height: "auto",
  minWidth: 200,
  maxWidth: undefined,
  minHeight: 100,
  maxHeight: undefined,
  position: "relative",
  top: undefined,
  left: undefined,
  right: undefined,
  bottom: undefined,
  zIndex: 1,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: 0,
  margin: "10px 0",
  backgroundColor: "transparent",
  borderRadius: 8,
  // Input styling
  inputWidth: "100%",
  inputHeight: "40px",
  inputBackgroundColor: "#ffffff",
  inputBorderColor: "#d9d9d9",
  inputBorderRadius: "6px",
  inputFontSize: "14px",
  inputFontFamily: "Arial, sans-serif",
  inputPadding: "8px 12px",
  // Label styling
  labelFontSize: "14px",
  labelFontWeight: "500",
  labelColor: "#333333",
  labelFontFamily: "Arial, sans-serif",
  labelMarginBottom: "4px",
  // Focus styling
  focusBorderColor: "#1890ff",
  focusBoxShadow: "0 0 0 2px rgba(24, 144, 255, 0.2)",
  // Error styling
  errorBorderColor: "#ff4d4f",
  errorBoxShadow: "0 0 0 2px rgba(255, 77, 79, 0.2)",
  // Validation
  errorMessage: '',
  className: ""
};

// The words above a question until its owner edits them there, as the settings of a Text.
export const questionWords = (p) => ({
  text: asQuestion(p.labelText, p.required), fontSize: p.labelFontSize, fontWeight: p.labelFontWeight, color: p.labelColor,
  fontFamily: p.labelFontFamily, marginBottom: p.labelMarginBottom, padding: '0', className: 'input-label'
});
