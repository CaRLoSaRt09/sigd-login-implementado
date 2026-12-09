"""campus_id y carrera_id de role_assignments pasan de texto a llave foránea (campuses y careers), en la misma columna.

Se renombra el campo y luego se cambia su tipo, para no borrar y volver a crear las columnas (Django lo haría así
por el cambio de nombre del campo, y se perderían los valores)."""
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("estructura", "0002_chen_estructura"),
        ("identidad", "0007_roles_iniciales"),
    ]

    operations = [
        migrations.RenameField("asignacionrol", "campus_id", "campus"),
        migrations.RenameField("asignacionrol", "carrera_id", "carrera"),
        migrations.AlterField(
            model_name="asignacionrol",
            name="campus",
            field=models.ForeignKey(
                blank=True, db_column="campus_id", null=True, on_delete=django.db.models.deletion.PROTECT,
                related_name="+", to="estructura.campus",
            ),
        ),
        migrations.AlterField(
            model_name="asignacionrol",
            name="carrera",
            field=models.ForeignKey(
                blank=True, db_column="carrera_id", null=True, on_delete=django.db.models.deletion.PROTECT,
                related_name="+", to="estructura.carrera",
            ),
        ),
    ]
