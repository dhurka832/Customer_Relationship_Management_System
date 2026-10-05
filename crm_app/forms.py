from django import forms 
from .models import Customer, Lead, FollowUp

class CustomerForm(forms.ModelForm):
    class Meta:
        model = Customer 
        fields = "__all__"

class LeadForm(forms.ModelForm):
    class Meta:
        model = Lead 
        fields = "__all__"

class FollowUpForm(forms.ModelForm):
    class Meta:
        model = FollowUp
        fields = "__all__"

class SendEmailForm(forms.Form):
    customer = forms.ModelChoiceField(
        queryset=Customer.objects.all().order_by('name'),
        required=False,
        empty_label="-- Select Customer (Optional) --",
        widget=forms.Select(attrs={'class': 'form-select', 'id': 'emailCustomerSelect'})
    )
    recipient_email = forms.EmailField(
        required=True,
        widget=forms.EmailInput(attrs={'class': 'form-input', 'placeholder': 'recipient@company.com', 'id': 'recipientEmailInput'})
    )
    subject = forms.CharField(
        max_length=255,
        required=True,
        widget=forms.TextInput(attrs={'class': 'form-input', 'placeholder': 'e.g. Project Proposal & Next Steps', 'id': 'emailSubjectInput'})
    )
    message = forms.CharField(
        required=True,
        widget=forms.Textarea(attrs={'class': 'form-textarea', 'rows': 7, 'placeholder': 'Write your message to the client...', 'id': 'emailMessageInput'})
    )
    log_followup = forms.BooleanField(
        required=False,
        initial=True,
        widget=forms.CheckboxInput(attrs={'style': 'width: 17px; height: 17px; accent-color: var(--brand-600); cursor: pointer;'})
    )